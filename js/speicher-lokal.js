// Lokale Datenablage: Die Daten liegen nur im Browser dieses Geräts (localStorage).
// Gegenstück mit gemeinsamer Datenbank: speicher-cloud.js (gleiche Funktionen). Gewählt wird in speicher.js.
// Die Oberfläche (app.js) benutzt nur die Funktionen von „speicher“ unten – sonst nichts.
//
// Aufbau der Daten:
//   personen[]    { id, name, email, gruppe }  (gruppe = Kennung für gemeinsame Konten, siehe rechnen.js)
//   kontoAktiv    Gemeinschaftskonto benutzen?
//   waehrung      Währungskürzel (Anzeige), z. B. „EUR“
//   kategorien[]  Texte
//   eintraege[]   siehe rechnen.js; dazu: id, nr (laufende Nummer), datum, titel, kategorie,
//                 geloescht, abschluss (id des Kassensturzes oder fehlt), angelegtVon/-Am, geaendertVon/-Am
//   abschluesse[] { id, monat ('JJJJ-MM'), datum (wann abgeschlossen), bezeichnung, von, bis, anzahl,
//                   gruppen[{name,betrag,mitglieder}], einzel[{name,betrag}], ueberweisungen[{von,an,vonName,anName,betrag}] }
//   zaehler       letzte vergebene laufende Nummer

import { startZustand } from './einkauf-start.js';
import { t } from './i18n.js';
import { debugGewaehlt, besitzerGeraet } from './debug.js';
import { muellAblage } from './muell-ablage.js';
import { todoAblage } from './todo-ablage.js';
import { vorratAblage } from './vorrat-ablage.js';

const KEY = 'haushalt.daten';
const EK_KEY = 'cave.einkauf.v1';
const MU_KEY = 'cave.muell.v1';
const TD_KEY = 'cave.todo.v1';
const VR_KEY = 'cave.vorrat.v1';

const neueDaten = () => ({
  version: 2,
  personen: [], // wird beim ersten Start abgefragt
  kontoAktiv: true,
  waehrung: 'EUR',
  kategorien: t('app.es.kategorienStandard').split('|'),
  eintraege: [],
  abschluesse: [],
  zaehler: 0,
});

// Ältere Prototyp-Daten (Version 1) kannten keine gemeinsamen Konten und keine E-Mail-Adressen.
function aktualisiere(d) {
  if (d.version < 2) {
    const vorlage = Object.fromEntries(neueDaten().personen.map(p => [p.id, p]));
    d.personen = d.personen.map(p => ({ email: '', gruppe: vorlage[p.id]?.gruppe ?? p.id, ...p }));
    d.version = 2;
  }
  return d;
}

function ausSpeicher() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.eintraege) && Array.isArray(d.personen)) return aktualisiere({ ...neueDaten(), ...d, version: d.version ?? 1 });
  } catch { /* nichts oder Unsinn gespeichert */ }
  return neueDaten();
}

let daten = ausSpeicher();
const hoerer = new Set();

function sichern() {
  try { localStorage.setItem(KEY, JSON.stringify(daten)); } catch { /* Speicher voll */ }
  hoerer.forEach(f => f());
}

// Änderungen aus einem anderen Tab/Fenster übernehmen
window.addEventListener('storage', e => {
  if (e.key === KEY) { daten = ausSpeicher(); hoerer.forEach(f => f()); }
});

function setzeIn(liste, objekt) {
  const i = liste.findIndex(x => x.id === objekt.id);
  if (i === -1) liste.push(objekt); else liste[i] = objekt;
}

// Einkaufslisten: der ganze Zustand liegt als Ganzes im Browser (Gegenstück: einkauf-cloud.js)
let ekZ = null;
function ekLade() {
  try {
    const z = JSON.parse(localStorage.getItem(EK_KEY));
    if (z?.v === 1 && Array.isArray(z.listen) && z.katalog) return z;
  } catch { /* nichts oder kaputt gespeichert */ }
  return startZustand();
}
const einkauf = {
  modus: 'lokal',
  ich: '',
  daten: () => (ekZ ??= ekLade()),
  bereit: () => true,
  leer: () => false,
  beiAenderung: () => () => {},
  speichere(z) { ekZ = z; try { localStorage.setItem(EK_KEY, JSON.stringify(z)); } catch { /* Speicher voll */ } },
};

// Müllkalender: Termine und Haken (Gegenstück: muell-cloud.js)
const muellHoerer = new Set();
const muellGeaendert = () => muellHoerer.forEach(f => f());
const muellLokal = muellAblage(MU_KEY, muellGeaendert);
const muell = { ...muellLokal, beiAenderung(f) { muellHoerer.add(f); return () => muellHoerer.delete(f); } };
window.addEventListener('storage', e => { if (e.key === MU_KEY) { muellLokal.neuLaden(); muellGeaendert(); } });

// Notvorrat (Gegenstück: vorrat-cloud.js)
const vorratHoerer = new Set();
const vorratGeaendert = () => vorratHoerer.forEach(f => f());
const vorratLokal = vorratAblage(VR_KEY, vorratGeaendert);
const vorrat = { ...vorratLokal, beiAenderung(f) { vorratHoerer.add(f); return () => vorratHoerer.delete(f); } };
window.addEventListener('storage', e => { if (e.key === VR_KEY) { vorratLokal.neuLaden(); vorratGeaendert(); } });

// To-do-Liste (Gegenstück: todo-cloud.js)
const todoHoerer = new Set();
const todoGeaendert = () => todoHoerer.forEach(f => f());
const todoLokal = todoAblage(TD_KEY, todoGeaendert);
const todo = { ...todoLokal, beiAenderung(f) { todoHoerer.add(f); return () => todoHoerer.delete(f); } };
window.addEventListener('storage', e => { if (e.key === TD_KEY) { todoLokal.neuLaden(); todoGeaendert(); } });

export const speicher = {
  modus: 'lokal',
  einkauf,
  muell,
  todo,
  vorrat,
  async init() { return 'bereit'; }, // lokal gibt es keine Anmeldung
  benutzer: () => null,
  meinePerson: () => null,
  testkonto: () => besitzerGeraet(), // ohne Konten: nur auf einem Gerät, auf dem schon ein Testkonto angemeldet war
  debug: () => speicher.testkonto() && debugGewaehlt(),
  vorschlagPerson: () => null,
  async setzeMitglieder() {},
  beiFehler() {},
  async anmelden() { return 'bereit'; },
  async abmelden() {},
  // aktuelle Daten (nur lesen!)
  daten: () => daten,
  // Änderungen melden (die Oberfläche zeichnet sich dann neu)
  beiAenderung(f) { hoerer.add(f); return () => hoerer.delete(f); },

  async neueNr() { daten.zaehler += 1; sichern(); return daten.zaehler; },
  async setzeEintrag(e) { setzeIn(daten.eintraege, e); sichern(); },
  async setzeEintraege(liste) { for (const e of liste) setzeIn(daten.eintraege, e); sichern(); },
  async setzeAbschluss(a) { setzeIn(daten.abschluesse, a); sichern(); },
  async loescheAbschluss(id) { daten.abschluesse = daten.abschluesse.filter(a => a.id !== id); sichern(); },
  async loescheEintragEndgueltig(id) { daten.eintraege = daten.eintraege.filter(e => e.id !== id); sichern(); },
  // personen, kontoAktiv, kategorien, waehrung
  async setzeEinstellungen(teil) { Object.assign(daten, teil); sichern(); },
  // Sicherung einspielen oder alles zurücksetzen (ohne Argument)
  async ersetzeAlles(neu) { daten = neu ? { ...neueDaten(), ...neu } : neueDaten(); sichern(); },
};
