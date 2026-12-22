// Gemeinsame Datenablage in Firebase (Firestore) mit Google-Anmeldung.
// Gleiche Funktionen wie speicher-lokal.js, damit die Oberfläche (app.js) nichts davon merkt.
//
// Aufbau in Firestore (alles unter haushalte/haus):
//   haushalte/haus                 personen, kontoAktiv, kategorien, waehrung, testmodus,
//                                  mitglieder ({E-Mail: {von, am, person?}} = wer hinein darf, jedes Mitglied darf einladen/entfernen),
//                                  konten ({E-Mail: Personen-Kennung} = feste Zuordnung Konto → Person, nur Besitzer),
//                                  testkonten ([E-Mail] = wer die Testmodus-Schalter sieht, nur Besitzer)
//   haushalte/haus/eintraege/{id}  ein Eintrag
//   haushalte/haus/abschluesse/{id} ein Monatsabschluss
//   haushalte/haus/meta/zaehler    { wert }  laufende Nummer der Einträge
//   Einkaufslisten: einkauf-cloud.js, Müllkalender: muell-cloud.js, To-do-Liste: todo-cloud.js, Notvorrat: vorrat-cloud.js
// Wer was darf, steht in den Sicherheitsregeln (Projekt-Ordner Firebase/firestore.rules), nicht hier.
//
// Das Firebase-Paket wird beim ersten Start direkt von Google geladen (kein Build-Schritt nötig).

import { FIREBASE_CONFIG, GOOGLE_WEB_CLIENT_ID } from './firebase-config.js';
import { t } from './i18n.js';
import { erzeugeEinkaufCloud } from './einkauf-cloud.js';
import { erzeugeMuellCloud } from './muell-cloud.js';
import { erzeugeTodoCloud } from './todo-cloud.js';
import { erzeugeVorratCloud } from './vorrat-cloud.js';
import { meldeDabei, speichereMitglieder, verbindeKonto } from './mitglieder-cloud.js';
import { debugGewaehlt, merkeBesitzerGeraet } from './debug.js';

const SDK = 'https://www.gstatic.com/firebasejs/11.10.0/';
const STANDARD_KATEGORIEN = t('app.es.kategorienStandard').split('|');

let fb; // geladene Firebase-Module
let auth, db, hausRef, nutzer = null;
let abmelder = []; // beendet die Live-Verbindungen
let haus = null, eintraege = [], abschluesse = [], zaehler = 0;
let gestartet = false; // erst nach der ersten Ladung die Oberfläche benachrichtigen
const hoerer = new Set();
const fehlerHoerer = new Set();
let ekInnen = null; // Einkaufslisten (einkauf-cloud.js), entsteht nach der Anmeldung
const ekHoerer = new Set();
let muInnen = null; // Müllkalender (muell-cloud.js), ebenso
const muHoerer = new Set();
let tdInnen = null; // To-do-Liste (todo-cloud.js), ebenso
const tdHoerer = new Set();
let vrInnen = null; // Notvorrat (vorrat-cloud.js), ebenso
const vrHoerer = new Set();

const leereDaten = () => ({
  version: 2, personen: [], kontoAktiv: true, waehrung: 'EUR', kategorien: STANDARD_KATEGORIEN, testmodus: true, konten: {}, testkonten: [], mitglieder: {},
  eintraege: [], abschluesse: [], zaehler: 0,
});
let daten = leereDaten();

function baue() {
  daten = {
    version: 2,
    personen: haus?.personen ?? [],
    kontoAktiv: haus?.kontoAktiv ?? true,
    waehrung: haus?.waehrung ?? 'EUR',
    kategorien: haus?.kategorien ?? STANDARD_KATEGORIEN,
    testmodus: haus?.testmodus ?? true,
    konten: haus?.konten && typeof haus.konten === 'object' ? haus.konten : {},
    testkonten: Array.isArray(haus?.testkonten) ? haus.testkonten : [],
    mitglieder: haus?.mitglieder ?? {},
    eintraege: [...eintraege].sort((a, b) => (a.nr ?? 0) - (b.nr ?? 0)),
    abschluesse: [...abschluesse].sort((a, b) => String(a.monat).localeCompare(String(b.monat))),
    zaehler,
  };
  if (gestartet) hoerer.forEach(f => f());
}

const sauber = o => JSON.parse(JSON.stringify(o)); // Firestore mag kein „undefined“
const warte = ms => new Promise(r => setTimeout(r, ms));
const meldeFehler = err => { console.error(err); fehlerHoerer.forEach(f => f(err)); };
// Schreiben: Fehler (z. B. von den Sicherheitsregeln) melden; offline nicht ewig warten – die Änderung wird später nachgeschickt.
const schreibe = p => Promise.race([p.catch(meldeFehler), warte(6000)]);

const eintragRef = id => fb.doc(hausRef, 'eintraege', id);
const abschlussRef = id => fb.doc(hausRef, 'abschluesse', id);
const zaehlerRef = () => fb.doc(hausRef, 'meta', 'zaehler');

// Die Sicherheitsregeln schlagen je Schritt im Haushalts-Dokument nach (Testmodus, Konten). Firestore erlaubt dabei höchstens
// 20 solcher Nachschlagevorgänge je Stapel – darum bewusst kleine Stapel (sonst: permission-denied bei vielen Einträgen).
const STAPEL = 8;
async function batches(operationen) {
  for (let i = 0; i < operationen.length; i += STAPEL) {
    const b = fb.writeBatch(db);
    for (const op of operationen.slice(i, i + STAPEL)) op(b);
    await schreibe(b.commit());
  }
}

function verbinde() {
  return new Promise(fertigMelden => {
    const da = { haus: false, e: false, a: false, z: false };
    let fertig = false;
    const pruefe = () => {
      if (fertig || !(da.haus && da.e && da.a && da.z)) return;
      fertig = true; gestartet = true; baue(); traeEinSich(); starteEinkauf(); starteMuell(); starteTodo(); starteVorrat(); fertigMelden('bereit');
    };
    const fehler = err => {
      if (!fertig) { fertig = true; trenne(); fertigMelden(err.code === 'permission-denied' ? 'verboten' : 'fehler'); }
      else meldeFehler(err);
    };
    hausRef = fb.doc(db, 'haushalte', 'haus');
    abmelder = [
      fb.onSnapshot(hausRef, s => { haus = s.exists() ? s.data() : null; da.haus = true; baue(); pruefe(); }, fehler),
      fb.onSnapshot(fb.collection(hausRef, 'eintraege'), s => { eintraege = s.docs.map(d => d.data()); da.e = true; baue(); pruefe(); }, fehler),
      fb.onSnapshot(fb.collection(hausRef, 'abschluesse'), s => { abschluesse = s.docs.map(d => d.data()); da.a = true; baue(); pruefe(); }, fehler),
      fb.onSnapshot(zaehlerRef(), s => { zaehler = s.exists() ? s.data().wert ?? 0 : 0; da.z = true; baue(); pruefe(); }, fehler),
    ];
  });
}

const meineMail = () => (nutzer?.email ?? '').toLowerCase();

function starteEinkauf() {
  if (ekInnen) return;
  ekInnen = erzeugeEinkaufCloud({ fb, db, hausRef, ich: meineMail(), bei: () => ekHoerer.forEach(f => f()), meldeFehler });
}
// Die Oberfläche hält dieses Objekt schon vor der Anmeldung fest; es reicht alles an ekInnen weiter, sobald es das gibt.
const einkauf = {
  modus: 'cloud',
  get ich() { return meineMail(); },
  daten: () => ekInnen?.daten() ?? null,
  bereit: () => !!ekInnen?.bereit(),
  leer: () => !!ekInnen?.leer(),
  beiAenderung(f) { ekHoerer.add(f); return () => ekHoerer.delete(f); },
  speichere(z) { ekInnen?.speichere(z); },
};
// Bewusst nicht Teil von „bereit“: Ein Fehler hier darf die übrige App nicht aussperren.
function starteMuell() {
  if (muInnen) return;
  muInnen = erzeugeMuellCloud({ fb, db, hausRef, bei: () => muHoerer.forEach(f => f()), meldeFehler });
}
const muell = {
  daten: () => muInnen?.daten() ?? null,
  beiAenderung(f) { muHoerer.add(f); return () => muHoerer.delete(f); },
  setzeTermine(termine, importiert) { muInnen?.setzeTermine(termine, importiert); },
  setzeHaken(termin, feld, wert) { muInnen?.setzeHaken(termin, feld, wert); },
  setzeInklusive(anzahl) { muInnen?.setzeInklusive(anzahl); },
  setzeVorlauf(jahr, anzahl) { muInnen?.setzeVorlauf(jahr, anzahl); },
};
function starteTodo() {
  if (tdInnen) return;
  tdInnen = erzeugeTodoCloud({ fb, db, hausRef, ich: meineMail(), bei: () => tdHoerer.forEach(f => f()), meldeFehler });
}
const todo = {
  daten: () => tdInnen?.daten() ?? null,
  beiAenderung(f) { tdHoerer.add(f); return () => tdHoerer.delete(f); },
  neu(aufgabe) { tdInnen?.neu(aufgabe); },
  aendere(id, teil) { tdInnen?.aendere(id, teil); },
  stelleZurueck(id, person, wert) { tdInnen?.stelleZurueck(id, person, wert); },
  loesche(id) { tdInnen?.loesche(id); },
};
function starteVorrat() {
  if (vrInnen) return;
  vrInnen = erzeugeVorratCloud({ fb, db, hausRef, bei: () => vrHoerer.forEach(f => f()), meldeFehler });
}
const vorrat = {
  daten: () => vrInnen?.daten() ?? null,
  beiAenderung(f) { vrHoerer.add(f); return () => vrHoerer.delete(f); },
  neu(liste) { vrInnen?.neu(liste); },
  aendere(id, teil) { vrInnen?.aendere(id, teil); },
  setzeCharge(id, cid, charge) { vrInnen?.setzeCharge(id, cid, charge); },
  loesche(id) { vrInnen?.loesche(id); },
};
const jetzt = () => new Date().toISOString();

// Wer hineinkommt, wird in der Mitgliederliste vermerkt:
// - steht die Person (z. B. der Besitzer) noch nicht darin, wird sie eingetragen,
// - und beim ersten Öffnen der App kommt „dabei“ (Zeitpunkt) dazu. Daran sieht man, ob eine Einladung angenommen wurde.
let dabeiGemeldet = '';
function traeEinSich() {
  const mail = meineMail();
  if (!mail || dabeiGemeldet === mail) return;
  dabeiGemeldet = mail;
  meldeDabei({ fb, hausRef, mail, zeit: jetzt() }).catch(err => { dabeiGemeldet = ''; console.warn(err.code ?? err); });
}

function trenne() {
  abmelder.forEach(f => f());
  ekInnen?.stoppe(); ekInnen = null;
  muInnen?.stoppe(); muInnen = null;
  tdInnen?.stoppe(); tdInnen = null;
  vrInnen?.stoppe(); vrInnen = null;
  abmelder = []; gestartet = false; dabeiGemeldet = ''; haus = null; eintraege = []; abschluesse = []; zaehler = 0; daten = leereDaten();
}

export const speicher = {
  modus: 'cloud',
  einkauf,
  muell,
  todo,
  vorrat,

  // Lädt Firebase und prüft, ob schon jemand angemeldet ist. Ergebnis: 'bereit' | 'anmelden' | 'verboten' | 'fehler'
  async init() {
    try {
      const [app, au, fs] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
      fb = { ...app, ...au, ...fs };
      const a = fb.initializeApp(FIREBASE_CONFIG);
      auth = fb.getAuth(a);
      try {
        db = fb.initializeFirestore(a, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
      } catch { db = fb.getFirestore(a); }
      nutzer = await new Promise(res => { const aus = fb.onAuthStateChanged(auth, u => { aus(); res(u); }); });
      return nutzer ? await verbinde() : 'anmelden';
    } catch (err) {
      console.error(err);
      return 'fehler';
    }
  },

  // Muss direkt aus einem Klick aufgerufen werden (sonst blockiert der Browser das Anmelde-Fenster).
  async anmelden() {
    // In der Android-App lässt Google kein Anmelde-Fenster zu: dort fragt die Hülle das Konto des Geräts und gibt das Zeichen weiter
    const nativ = !!(window.Capacitor?.isNativePlatform?.() && window.Capacitor?.nativePromise);
    try {
      if (nativ) {
        const r = await window.Capacitor.nativePromise('CaveLogin', 'anmelden', { clientId: GOOGLE_WEB_CLIENT_ID });
        await fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(r.idToken));
      } else {
        const anbieter = new fb.GoogleAuthProvider();
        anbieter.setCustomParameters({ prompt: 'select_account' });
        await fb.signInWithPopup(auth, anbieter);
      }
      nutzer = auth.currentUser;
      return await verbinde();
    } catch (err) {
      if (nativ) { if (err?.code !== 'abgebrochen') { console.error(err); return 'fehler'; } return 'anmelden'; }
      if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') console.error(err);
      return 'anmelden';
    }
  },

  async abmelden() { trenne(); if (auth) await fb.signOut(auth); nutzer = null; },
  benutzer: () => nutzer ? { email: nutzer.email, name: nutzer.displayName } : null,
  // Feste Zuordnung Google-Konto → Person. Nur ein Testkonto im Debug Mode darf (mit Testschalter) selbst wählen, als wen es handelt.
  meinePerson: () => {
    if (!nutzer || (daten.testmodus && speicher.debug())) return null;
    return daten.konten[meineMail()] ?? null;
  },
  // Darf dieses Konto den Debug Mode einschalten? debug(): ist er auf diesem Gerät eingeschaltet (blendet die Testfunktionen ein)?
  testkonto: () => {
    const ja = daten.testkonten.includes(meineMail());
    if (ja) merkeBesitzerGeraet();
    return ja;
  },
  debug: () => speicher.testkonto() && debugGewaehlt(),
  beiFehler(f) { fehlerHoerer.add(f); },
  // Hat das Konto noch keine Person, wird die gewählte einmalig fest eingetragen (ohne Erlaubnis passiert nichts).
  beanspruchePerson(person) {
    if (!nutzer || !person || daten.konten[meineMail()]) return;
    verbindeKonto({ fb, hausRef, mail: meineMail(), person }).catch(err => console.warn(err.code ?? err));
  },
  // Wurde man mit einer Person eingeladen, schlägt die App diese Person als „Ich bin“ vor.
  vorschlagPerson: () => daten.mitglieder[meineMail()]?.person ?? null,
  // Neue Liste übergeben (Einladen = Eintrag dazu, Entfernen = Eintrag weg); geschrieben wird nur der Unterschied. Alle Mitglieder dürfen das.
  async setzeMitglieder(liste) { await schreibe(speichereMitglieder({ fb, hausRef, vorher: daten.mitglieder, nachher: liste })); },

  daten: () => daten,
  beiAenderung(f) { hoerer.add(f); return () => hoerer.delete(f); },

  async neueNr() {
    try {
      return await fb.runTransaction(db, async tx => {
        const s = await tx.get(zaehlerRef());
        const n = (s.exists() ? s.data().wert ?? 0 : 0) + 1;
        tx.set(zaehlerRef(), { wert: n });
        return n;
      });
    } catch (err) { // z. B. offline: nächste freie Nummer aus den vorhandenen Einträgen
      meldeFehler(err);
      return Math.max(zaehler, ...eintraege.map(e => e.nr ?? 0)) + 1;
    }
  },
  async setzeEintrag(e) { await schreibe(fb.setDoc(eintragRef(e.id), sauber(e))); },
  async setzeEintraege(liste) { await batches(liste.map(e => b => b.set(eintragRef(e.id), sauber(e)))); },
  async setzeAbschluss(a) { await schreibe(fb.setDoc(abschlussRef(a.id), sauber(a))); },
  async loescheAbschluss(id) { await schreibe(fb.deleteDoc(abschlussRef(id))); },
  async loescheEintragEndgueltig(id) { await schreibe(fb.deleteDoc(eintragRef(id))); },

  // personen, kontoAktiv, kategorien, waehrung, testmodus
  async setzeEinstellungen(teil) {
    const basis = haus ? {} : { version: 2, testmodus: true, kontoAktiv: daten.kontoAktiv, kategorien: daten.kategorien, mitglieder: { [meineMail()]: { von: meineMail(), am: jetzt() } } };
    await schreibe(fb.setDoc(hausRef, sauber({ ...basis, ...teil }), { merge: true }));
  },

  // Sicherung einspielen oder alles zurücksetzen (ohne Argument). Löscht dabei alle vorhandenen Einträge und Abschlüsse.
  async ersetzeAlles(neu) {
    // Schutz der gemeinsamen Daten: Nur eine noch leere Datenbank darf befüllt werden (erste Einrichtung)
    if (eintraege.length || abschluesse.length) return;
    await batches([
      ...eintraege.map(e => b => b.delete(eintragRef(e.id))),
      ...abschluesse.map(a => b => b.delete(abschlussRef(a.id))),
    ]);
    const d = neu ? { ...leereDaten(), ...neu } : leereDaten();
    await schreibe(fb.setDoc(hausRef, sauber({
      version: 2, personen: d.personen, kontoAktiv: d.kontoAktiv, waehrung: d.waehrung, kategorien: d.kategorien,
      ...(haus ? {} : { testmodus: true, mitglieder: { [meineMail()]: { von: meineMail(), am: jetzt() } } }),
    }), { merge: true }));
    await schreibe(fb.setDoc(zaehlerRef(), { wert: d.zaehler ?? 0 }));
    await batches([
      ...d.eintraege.map(e => b => b.set(eintragRef(e.id), sauber(e))),
      ...d.abschluesse.map(a => b => b.set(abschlussRef(a.id), sauber(a))),
    ]);
  },
};
