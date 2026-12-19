// Sprachverwaltung: alle Texte der App stehen in js/lang/<modul>.js, je Sprache nebeneinander.
// (Gleiches Gerüst wie in der Wetter-App Cirrus/Nimbus.)
//
// So benutzt man es:
//   import { t } from './i18n.js';
//   t('modul.schluessel')                    → Text in der gewählten Sprache
//   t('modul.schluessel', { n: 3 })          → ersetzt {n} im Text
// Texte dürfen auch Funktionen sein (für Mehrzahl): 'modul.tage': v => v.n === 1 ? '1 Tag' : `${v.n} Tage`
//
// In index.html: data-i18n="schluessel" (Text), data-i18n-html="schluessel" (Text mit HTML),
// data-i18n-attr="aria-label:schluessel;placeholder:schluessel2" (Attribute).
//
// Neue Sprache hinzufügen: unten in SPRACHEN eintragen und in js/lang/*.js einen Block mit dem
// Sprachkürzel ergänzen (Schlüssel wie bei „de“). Fehlt ein Text, springt die App auf Deutsch zurück.
// Die Erkennung von Mengen und Abteilungen beim Tippen hat eigene Regeln je Sprache: js/einkauf.js (dort MUSTER und die REGELN-Listen).
import TEILE from './lang/alle.js';
import { WAEHRUNGEN } from './rechnen.js';
export { WAEHRUNGEN };

// locale = Zahlen-/Datumsformat der Sprache
export const SPRACHEN = [
  { code: 'de', name: 'Deutsch', locale: 'de-DE' },
  { code: 'en', name: 'English', locale: 'en-GB' },
];
const STANDARD = 'de';
const SPEICHER = 'haushalt.sprache';

let waehrung = WAEHRUNGEN[0];
export const setzeWaehrung = code => { waehrung = WAEHRUNGEN.includes(code) ? code : WAEHRUNGEN[0]; };

// Alle Teil-Dateien zu einem Wörterbuch je Sprache zusammenführen.
const woerter = {};
for (const teil of Object.values(TEILE)) {
  for (const [code, texte] of Object.entries(teil)) Object.assign(woerter[code] ??= {}, texte);
}

// ?sprache=en in der Adresse wählt die Sprache (für Links, z. B. auf die englische Anleitung) und merkt sie sich.
function gespeicherteSprache() {
  try {
    const gewuenscht = new URLSearchParams(location.search).get('sprache');
    if (SPRACHEN.some(s => s.code === gewuenscht)) { localStorage.setItem(SPEICHER, JSON.stringify(gewuenscht)); return gewuenscht; }
  } catch { /* ohne Browser (Tests) */ }
  try {
    const code = JSON.parse(localStorage.getItem(SPEICHER));
    if (SPRACHEN.some(s => s.code === code)) return code;
  } catch { /* nichts gespeichert */ }
  return STANDARD;
}
const aktuell = gespeicherteSprache();

export const sprache = () => aktuell;
export const locale = () => SPRACHEN.find(s => s.code === aktuell).locale;

// Sprache wechseln: speichern und neu laden, dann baut sich alles in der neuen Sprache auf.
export function setzeSprache(code) {
  if (!SPRACHEN.some(s => s.code === code) || code === aktuell) return;
  try { localStorage.setItem(SPEICHER, JSON.stringify(code)); } catch { /* Speicher voll */ }
  const adresse = new URL(location.href);
  adresse.searchParams.delete('sprache');
  if (document.querySelector('#anleitung[open]')) adresse.searchParams.set('einrichten', 'an'); // Anleitung wieder öffnen
  location.replace(adresse.href);
}

// Ein Text in allen Sprachen: um gespeicherte Standardnamen (z. B. Abteilungen) in jeder Sprache wiederzuerkennen.
export const alleFassungen = schluessel => SPRACHEN.map(s => woerter[s.code]?.[schluessel]).filter(x => typeof x === 'string');

// Die Standard-Kategorien, die die App selbst angelegt hat, in der gewählten Sprache zeigen; eigene bleiben, wie getippt.
export function kategorieName(k) {
  for (const liste of alleFassungen('app.es.kategorienStandard')) {
    const i = liste.split('|').indexOf(k);
    if (i >= 0) return t('app.es.kategorienStandard').split('|')[i] ?? k;
  }
  return k;
}

// Sprachwahl als Knöpfe, für Seiten ohne Menü (Anmeldung, Erststart, Anleitung)
export const sprachKnoepfe = () => `<div class="chips sprachwahl" role="group" aria-label="Sprache / Language">${SPRACHEN.map(s =>
  `<button type="button" class="chip" data-sprache="${s.code}" lang="${s.code}" aria-pressed="${s.code === aktuell}">${s.name}</button>`).join('')}</div>`;
if (typeof document !== 'undefined') {
  document.addEventListener('click', ev => {
    const knopf = ev.target.closest?.('[data-sprache]');
    if (knopf) setzeSprache(knopf.dataset.sprache);
  });
}

export const waehrungName = code => new Intl.DisplayNames(locale(), { type: 'currency' }).of(code);

export function t(schluessel, werte) {
  let text = woerter[aktuell]?.[schluessel] ?? woerter[STANDARD]?.[schluessel];
  if (text === undefined) {
    console.warn('Text fehlt:', schluessel);
    return schluessel;
  }
  if (typeof text === 'function') return text(werte || {});
  return werte ? text.replace(/\{(\w+)\}/g, (m, k) => (k in werte ? werte[k] : m)) : text;
}

// Geld: ganze Cent → „12,50 €“ (Schreibweise je nach Sprache, Währung je nach Haushalt; umgerechnet wird nichts)
export const geld = cent =>
  (cent / 100).toLocaleString(locale(), { style: 'currency', currency: waehrung, currencyDisplay: 'narrowSymbol' });

// Geld mit Vorzeichen für Stände: „+272,33 €“ / „−139,67 €“
export const geldMitVorzeichen = cent =>
  (cent > 0 ? '+' : cent < 0 ? '−' : '') + geld(Math.abs(cent));

// Cent → Text für ein Eingabefeld („45,00“, ohne Währungszeichen und Tausenderpunkt)
export const betragText = cent =>
  (cent / 100).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });

// Namen aufzählen: „Anna und Ben“ / „Anna, Ben und Clara“ (je nach Sprache)
export const namenListe = namen =>
  new Intl.ListFormat(locale(), { style: 'long', type: 'conjunction' }).format(namen);

// Datum aus „JJJJ-MM-TT“
const alsDatum = iso => new Date(iso + 'T12:00:00');
export const datumKurz = iso =>
  alsDatum(iso).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
export const datumTag = iso =>
  alsDatum(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'short' });
export const datumWochentag = iso =>
  alsDatum(iso).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
export const monatUeberschrift = iso =>
  alsDatum(iso).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });

// Name für einen Zeitraum, z. B. „Dezember 2026“ oder „Oktober – Dezember 2026“
export function zeitraumName(von, bis) {
  const a = alsDatum(von);
  const b = alsDatum(bis);
  const monat = d => d.toLocaleDateString(locale(), { month: 'long' });
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return monatUeberschrift(bis);
  if (a.getFullYear() === b.getFullYear()) return `${monat(a)} – ${monatUeberschrift(bis)}`;
  return `${monatUeberschrift(von)} – ${monatUeberschrift(bis)}`;
}

// Statischen Text in index.html (oder einem Teil davon) übersetzen.
export function uebersetzeSeite(wurzel = document) {
  document.documentElement.lang = aktuell;
  for (const el of wurzel.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of wurzel.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
  for (const el of wurzel.querySelectorAll('[data-i18n-attr]')) {
    for (const paar of el.dataset.i18nAttr.split(';')) {
      const [attribut, schluessel] = paar.split(':').map(s => s.trim());
      if (attribut && schluessel) el.setAttribute(attribut, t(schluessel));
    }
  }
  document.title = t('app.titel');
}
