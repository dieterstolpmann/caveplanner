// Gemeinsames für alle Bausteine: Daten, „wer bin ich“, kleine Helfer, Standard-Dialoge und die Sicherung.
// Veränderliche Werte (S, ich, FT) lesen die Bausteine direkt; ändern geht nur über die setze…-Funktionen.
import { t, setzeWaehrung } from './i18n.js';
import { KONTO, uebertragEintraege } from './rechnen.js';
import { speicher } from './speicher.js';

export const ICH_KEY = 'haushalt.ich';
export const $ = (sel, wurzel = document) => wurzel.querySelector(sel);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dlg = $('#dlg');

export let S = speicher.daten();
export let FT = null; // Finanz-Testmodus: die Kopie auf diesem Gerät (finanz-test.js), sonst null
export const setzeFT = x => { FT = x; };
export const finanz = () => FT ?? speicher; // hierhin gehen alle Änderungen an den Finanzen
// S.eintraege enthält zusätzlich die Übertrags-Zeilen aus den Abschlüssen (Feld „uebertrag“): nur ansehen und rechnen, nie speichern
export const ladeS = () => {
  const d = FT ? { ...speicher.daten(), ...FT.daten() } : speicher.daten();
  S = { ...d, eintraege: [...d.eintraege, ...uebertragEintraege(d.abschluesse)] };
  setzeWaehrung(S.waehrung);
};

export let ich = localStorage.getItem(ICH_KEY);
export const setzeIch = id => { ich = id; };
export const festeWahl = () => { if (FT) return; const p = speicher.meinePerson(); if (p) ich = p; };

// Die Hülle (app.js) trägt hier ein, wie neu gezeichnet und die Seite gewechselt wird.
export let zeichne = () => {};
export let geheZu = () => {};
export let zeichneBeiDaten = () => {};
export const setzeHuelle = h => { ({ zeichne, geheZu, zeichneBeiDaten } = h); };

export const aufgeklappt = new Set(); // Menü: was aufgeklappt ist, soll ein Neuzeichnen überstehen

export const heute = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const name = id => (id === KONTO ? t('app.konto') : S.personen.find(p => p.id === id)?.name ?? '?');
export const personenIds = () => S.personen.map(p => p.id);

// ---------- Dialoge ----------

export function bestaetige(titel, textHtml, okText, gefahr = false) {
  return new Promise(fertig => {
    const d = $('#bestaetigung');
    d.innerHTML = `<form method="dialog"><h2>${esc(titel)}</h2><div class="dlgtext">${textHtml}</div>
      <div class="knoepfe"><button class="sek" value="nein" autofocus>${esc(t('app.abbrechen'))}</button>
      <button class="${gefahr ? 'gefahr' : 'prim'}" value="ja">${esc(okText ?? t('app.ok'))}</button></div></form>`;
    d.returnValue = '';
    d.onclose = () => fertig(d.returnValue === 'ja');
    d.showModal();
    d.scrollTop = 0; // immer von oben, auch wenn der vorige Dialog gescrollt war
  });
}

export function meldung(titel, textHtml) {
  const d = $('#bestaetigung');
  d.innerHTML = `<form method="dialog"><h2>${esc(titel)}</h2><div class="dlgtext">${textHtml}</div>
    <div class="knoepfe"><button class="prim" value="ok">${esc(t('app.ok'))}</button></div></form>`;
  d.onclose = null;
  d.showModal();
}

// ---------- Daten sichern ----------

export function sicherungExportieren() {
  const blob = new Blob([JSON.stringify(speicher.daten(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `haushalt-sicherung-${heute()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function sicherungEinlesen(datei) {
  let neu;
  try { neu = JSON.parse(await datei.text()); } catch { neu = null; }
  if (!neu || !Array.isArray(neu.eintraege) || !Array.isArray(neu.personen)) {
    return meldung(t('app.es.sicherungImport'), `<p>${esc(t('app.sicherung.ungueltig'))}</p>`);
  }
  const ok = await bestaetige(t('app.es.sicherungImport'), `<p>${esc(t('app.sicherung.frage', { anzahl: neu.eintraege.length }))}</p>`, t('app.sicherung.ok'), true);
  if (ok && !FT) await speicher.ersetzeAlles(neu);
}
