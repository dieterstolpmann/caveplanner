// Hülle der Haushalts-App: Leiste, Seitenwechsel, Zurück-Taste, Ereignisse verteilen, Start.
// Die Bereiche selbst stecken in eigenen Bausteinen (siehe bausteine.js). Alle Texte kommen über t().
import { t, geldMitVorzeichen, uebersetzeSeite } from './i18n.js';
import { speicher } from './speicher.js';
import { einkaufInit } from './einkauf-ui.js';
import { FINANZ_TABS } from './finanzen-ui.js';
import { BAUSTEINE, baustein } from './bausteine.js';
import { testAn, testKachel, testAktionen, testPruefen, testWiederherstellen } from './testmodus.js';
import {
  ICH_KEY, $, esc, dlg, ladeS, ich, setzeIch, festeWahl, setzeHuelle, aufgeklappt, personenIds, bestaetige, meldung,
} from './gemeinsam.js';
import { zeichneEinstellungen, menueAktionen, menueAenderung } from './menue.js';
import { einrichtung, ichAbfragen, anmeldeSeite, verbindePerson } from './anmeldung.js';
import { starteMeldungen } from './meldungen.js';
import { huelleVersion, updateHinweis, pruefeUpdate, setzeNeuMalen, huelleAktionen } from './huelle.js';
import { anleitungBeimStart } from './anleitung.js';
import { zeigeSeitenhilfe } from './seitenhilfe.js';
import { ICONS, BEREICHE } from './icons.js';

// Wo man zuletzt war (Hauptpunkt unten, Reiter oben), merkt sich dieses Gerät: Nach Neuladen oder Neustart geht es dort weiter.
const ORT_KEY = 'cave.ort';
function gemerkterOrt() {
  try {
    const o = JSON.parse(localStorage.getItem(ORT_KEY));
    if (BEREICHE.includes(o?.b) && FINANZ_TABS.includes(o.t)) return o;
  } catch { /* nichts oder Unsinn gespeichert */ }
  return null;
}
const merkeOrt = () => { try { localStorage.setItem(ORT_KEY, JSON.stringify({ b: bereich, t: tab })); } catch { /* Speicher voll */ } };
const startOrt = gemerkterOrt();
let bereich = startOrt?.b ?? 'finanzen'; // Hauptpunkt der Leiste unten
let tab = startOrt?.t ?? 'uebersicht'; // zweites Menü oben (nur in Finanzen)
const seitenwechsel = () => { for (const b of BAUSTEINE) b.seitenwechsel?.(); };

// ---------- Zeichnen ----------

// Hinweise der Bausteine (z. B. „morgen Gelber Sack“) über allen Seiten, auch über der eigenen
function zeichneHinweise() {
  $('#hinweise').innerHTML = updateHinweis() + BAUSTEINE.map(b => b.hinweis?.() ?? '').join('');
}

function zeichne() {
  for (const b of document.querySelectorAll('#leiste [data-bereich]')) {
    b.setAttribute('aria-current', String(b.dataset.bereich === bereich));
  }
  const b = baustein(bereich);
  $('#titel').textContent = t('app.bereich.' + bereich);

  // Oben rechts: ein Betrag, falls ein Baustein einen hat. Der Wert wird immer nachgeführt, sichtbar ist er nur dort.
  const kopfStand = $('#kopfStand');
  const stand = BAUSTEINE.map(x => x.kopfStand?.() ?? null).find(v => v !== null) ?? null;
  if (stand !== null) {
    kopfStand.textContent = geldMitVorzeichen(stand);
    kopfStand.className = 'stand ' + (stand > 0 ? 'plus' : stand < 0 ? 'minus' : 'null');
  }
  kopfStand.hidden = !(b?.kopfStand && stand !== null);

  // Zweites Menü oben
  const tabs = $('#tabs');
  tabs.hidden = !b?.tabs;
  if (b?.tabs) tabs.innerHTML = b.tabs(tab);
  $('#neuKnopf').hidden = !b?.neuKnopf?.(tab);

  $('#inhalt').innerHTML = b ? b.zeichne(tab) : zeichneEinstellungen();
  b?.nachZeichnen?.(tab);
  zeichneHinweise();
  zeichneKachel();

  // Kennzeichen neben dem Titel: „Produktiv“ und „Testmodus“ nur bei eingeschaltetem Debug Mode (Testkonto), sonst wie bei allen
  const art = !speicher.debug() ? '' : testAn() ? 'test' : b?.marke?.() ?? '';
  const marke = $('.titelblock .mockup');
  if (marke) {
    marke.hidden = art !== 'test' && art !== 'produktiv';
    marke.textContent = marke.hidden ? '' : t(art === 'test' ? 'app.testmarke' : 'app.produktiv');
    marke.classList.toggle('test', art === 'test');
    marke.classList.toggle('produktiv', art === 'produktiv');
  }
  document.body.classList.toggle('ek-test', art === 'test');
}
const zeichneBeiDaten = () => { if (!baustein(bereich)?.zeichnetSelbst) zeichne(); };

// Testmodus-Kachel unter der Überschrift (nur im Debug Mode); sie bleibt beim Scrollen stehen
function zeichneKachel() {
  const kachel = $('#testKachel');
  const html = testKachel(baustein(bereich)?.testLeiste?.() ?? '');
  kachel.hidden = !html;
  kachel.classList.toggle('an', testAn());
  kachel.innerHTML = html;
}

// Leiste ganz unten: ein Symbol mit kleinem Untertitel je Hauptpunkt
function baueLeiste() {
  $('#leiste').innerHTML = BEREICHE.map(b =>
    `<button type="button" data-bereich="${b}">${ICONS[b]}<span>${esc(t('app.nav.' + b))}</span></button>`).join('');
}

// ---------- Zurück-Taste ----------
// Jede Seitenänderung (unten/oben) und jeder geöffnete Dialog bekommt einen Eintrag im Verlauf.
// So geht „Zurück“ (Handy-Taste oder Wischgeste) eine Seite zurück bzw. schließt den Dialog, statt die App zu verlassen.

let ausstehend = 0; // selbst ausgelöste history.back()-Schritte, auf die noch gewartet wird
let nachBack = []; // Verlaufs-Einträge, die erst nach diesen Schritten angelegt werden dürfen
let dlgZaehler = 0;
const nachHistory = f => { if (ausstehend > 0) nachBack.push(f); else f(); };
function zurueck() { ausstehend++; history.back(); }

function geheZu(b, tb) {
  const geaendert = b !== bereich || tb !== tab;
  bereich = b; tab = tb;
  merkeOrt();
  if (geaendert) nachHistory(() => history.pushState({ b, t: tb }, ''));
}

const showModalOriginal = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function () {
  showModalOriginal.call(this);
  const id = ++dlgZaehler;
  let gepusht = false;
  this._eintrag = id;
  nachHistory(() => { if (this._eintrag === id) { history.pushState({ dlg: id }, ''); gepusht = true; } });
  this.addEventListener('close', () => {
    if (this._eintrag !== id) return;
    this._eintrag = 0;
    if (gepusht) zurueck(); // Dialog per Knopf geschlossen: den Verlaufs-Eintrag wieder entfernen
  }, { once: true });
};

window.addEventListener('popstate', ev => {
  if (ausstehend > 0) {
    ausstehend--;
    if (!ausstehend) { const f = nachBack; nachBack = []; f.forEach(x => x()); }
    return;
  }
  const offen = [$('#seitenhilfe'), $('#anleitung'), $('#bestaetigung'), $('#abtwahl'), dlg].find(d => d?.open);
  if (offen) { offen._eintrag = 0; offen.close(); return; } // „Zurück“ schließt den obersten Dialog
  const s = ev.state;
  if (s?.dlg) { zurueck(); return; } // übrig gebliebener Dialog-Eintrag: überspringen
  if (s?.b) { bereich = s.b; tab = s.t; merkeOrt(); seitenwechsel(); zeichne(); window.scrollTo(0, 0); }
});
history.replaceState({ b: bereich, t: tab }, '');
setzeHuelle({ zeichne, geheZu, zeichneBeiDaten });

// ---------- Ereignisse ----------

const AKTIONEN = Object.assign({}, menueAktionen, testAktionen, huelleAktionen, ...BAUSTEINE.map(b => b.aktionen ?? {}));
const wechsle = (b, tb) => { geheZu(b, tb); seitenwechsel(); zeichne(); window.scrollTo(0, 0); };

document.addEventListener('click', async ev => {
  const nav = ev.target.closest('#leiste [data-bereich], #hinweise [data-bereich]');
  if (nav) return wechsle(nav.dataset.bereich, tab);
  const reiter = ev.target.closest('#tabs [data-tab]');
  if (reiter) return wechsle(bereich, reiter.dataset.tab);
  if (ev.target.closest('#neuKnopf')) return baustein(bereich)?.neu?.();
  if (ev.target.closest('#hilfeKnopf')) return zeigeSeitenhilfe(bereich);
  const knopf = ev.target.closest('[data-aktion]');
  if (knopf) await AKTIONEN[knopf.dataset.aktion]?.(knopf.dataset, knopf);
});

document.addEventListener('keydown', ev => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('[data-aktion="eintrag"]')) { ev.preventDefault(); ev.target.click(); }
});

document.addEventListener('input', ev => { for (const b of BAUSTEINE) b.eingabe?.(ev.target); });

document.addEventListener('change', async ev => {
  const el = ev.target;
  for (const b of BAUSTEINE) await b.aenderung?.(el);
  await menueAenderung(el);
});

document.addEventListener('toggle', ev => {
  const key = ev.target.dataset?.auf;
  if (key) { if (ev.target.open) aufgeklappt.add(key); else aufgeklappt.delete(key); }
}, true);

speicher.beiAenderung(() => {
  testPruefen();
  ladeS(); festeWahl(); // die Zuordnung Konto → Person kommt mit den Daten
  zeichneBeiDaten();
  zeichneKachel();
});

for (const b of BAUSTEINE) b.abonniere?.(() => {
  if (document.body.classList.contains('anmeldung')) return;
  if (bereich === b.id || bereich === 'menue') zeichne(); else zeichneHinweise();
});
// Am nächsten Tag (oder abends) wieder hervorgeholt: Hinweise, Müllkalender und To-do-Liste auf den neuen Stand bringen
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || document.body.classList.contains('anmeldung')) return;
  if (bereich === 'muell' || bereich === 'todo') zeichne(); else zeichneHinweise();
});

// ---------- Start ----------

async function start() {
  uebersetzeSeite();
  $('#fussVersion').textContent = 'v' + (self.APP_VERSION ?? '') + (huelleVersion() ? ' · Android ' + huelleVersion() : ''); // in der App auch die Nummer der Hülle
  baueLeiste();
  speicher.beiFehler(err => meldung(t('app.cloud.fehlerTitel'), `<p>${esc(t('app.cloud.fehlerText', { code: err?.code ?? '?' }))}</p>`));
  await anleitungBeimStart();
  let status = await speicher.init();
  while (status !== 'bereit') status = await anmeldeSeite(status);
  document.body.classList.remove('anmeldung');
  testWiederherstellen();
  ladeS();
  festeWahl();
  const vorschlag = speicher.vorschlagPerson();
  if (!ich && vorschlag && personenIds().includes(vorschlag)) { setzeIch(vorschlag); localStorage.setItem(ICH_KEY, ich); }
  verbindePerson(personenIds().includes(vorschlag) ? vorschlag : ich);
  zeichne();
  if (!einrichtung()) ichAbfragen();
  starteMeldungen(); // nur in der Android-App
  setzeNeuMalen(zeichneHinweise);
  pruefeUpdate(); // Android-App: gibt es eine neuere Hülle?
}
einkaufInit({ neuZeichnen: zeichne, bestaetige, meldung });
start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
