// Auswahlliste für Abteilungen: ein eigenes kleines Fenster (#abtwahl), das sich über den offenen Dialog legt – dort geht
// nichts Eingetipptes verloren. Oben „neue Abteilung“, je Zeile ein Stift zum Umbenennen und (darin) zum Löschen mit Rückfrage.
// Was „gewählt“, „angelegt“ oder „gelöscht“ bedeutet, sagt der Aufrufer (einkauf-ui.js) über cfg.
import { t } from './i18n.js';
import { STIFT, EIMER } from './icons.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, wurzel = document) => wurzel.querySelector(sel);
const fenster = () => $('#abtwahl');

// cfg: { titel, wert, leer: [[wert, text]], ids(), name(id), anlegen(name) → id, umbenennen(id, name) → ok,
//        nutzung(id) → {eintraege, vorgaben}, ziele(id) → [[id, name]], loeschen(id, modus, ziel), wahl(wert), geaendert() }
let cfg = null;
let bearb = null; // Kennung der Zeile, die gerade bearbeitet wird

export function abtWahlOeffnen(einstellungen) {
  cfg = einstellungen;
  bearb = null;
  const d = fenster();
  d.onclick = klick;
  d.onsubmit = abschicken;
  liste();
  if (!d.open) d.showModal();
}

function schliessen() { const d = fenster(); if (d.open) d.close(); }

function zeileHtml(id) {
  const name = cfg.name(id);
  if (id === bearb) {
    return `<li class="ek-wbearb"><form class="reihe" data-aw-form="name" data-id="${esc(id)}" autocomplete="off">
      <input name="name" value="${esc(name)}" aria-label="${esc(t('einkauf.name'))}" autocomplete="off">
      <button type="submit" class="prim klein" aria-label="${esc(t('einkauf.speichern'))}">✓</button>
      ${id === 'sonstiges' ? '' : `<button type="button" class="gefahr klein" data-aw="weg" data-id="${esc(id)}" aria-label="${esc(t('einkauf.abtLoeschen', { name }))}">${EIMER}</button>`}
      <button type="button" class="sek klein" data-aw="bearbZu" aria-label="${esc(t('app.abbrechen'))}">✕</button></form></li>`;
  }
  return `<li><button type="button" class="ek-wname" data-aw="wahl" data-wert="${esc(id)}" aria-pressed="${id === cfg.wert}">${esc(name)}</button>
    <button type="button" class="ek-wstift" data-aw="stift" data-id="${esc(id)}" aria-label="${esc(t('einkauf.abtUmbenennen', { name }))}">${STIFT}</button></li>`;
}

function liste(fehler = '') {
  const d = fenster();
  const rollen = $('.ek-wahl', d)?.scrollTop ?? 0;
  // tabindex/autofocus auf der Überschrift: sonst springt beim Öffnen gleich die Tastatur auf
  d.innerHTML = `<div class="ek-wkopf"><h2 tabindex="-1" autofocus>${esc(cfg.titel)}</h2>
      <button type="button" class="sek klein" data-aw="zu" aria-label="${esc(t('app.schliessen'))}">✕</button></div>
    <form class="reihe" data-aw-form="neu" autocomplete="off"><input name="neu" placeholder="＋ ${esc(t('einkauf.abtNeu'))} …" aria-label="${esc(t('einkauf.abtNeu'))}" autocomplete="off" autocapitalize="sentences" enterkeyhint="done">
      <button type="submit" class="sek klein" aria-label="${esc(t('einkauf.anlegen'))}">＋</button></form>
    ${fehler ? `<p class="fehler" role="alert">${esc(fehler)}</p>` : ''}
    <ul class="ek-wahl">${(cfg.leer ?? []).map(([w, text]) => `<li><button type="button" class="ek-wname ek-wleer" data-aw="wahl" data-wert="${esc(w)}" aria-pressed="${w === cfg.wert}">${esc(text)}</button></li>`).join('')}
      ${cfg.ids().map(zeileHtml).join('')}</ul>`;
  $('.ek-wahl', d).scrollTop = rollen;
}

function loeschFrage(id) {
  const d = fenster(), name = cfg.name(id), ziele = cfg.ziele(id);
  d.innerHTML = `<h2 tabindex="-1" autofocus>${esc(t('einkauf.abtLoeschen', { name }))}</h2><p>${esc(t('einkauf.abtLoeschenWas'))}</p><p class="leise">${esc(t('einkauf.abtLoeschenZahl', cfg.nutzung(id)))}</p>
    <label class="schalter"><input type="radio" name="ekAModus" value="verschieben" checked> ${esc(t('einkauf.abtLoeschenVerschieben'))}</label>
    <select id="ekAWZiel" aria-label="${esc(t('einkauf.abtZiel'))}">${ziele.map(([w, n]) => `<option value="${esc(w)}"${w === 'sonstiges' ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <label class="schalter"><input type="radio" name="ekAModus" value="keine"> ${esc(t('einkauf.abtLoeschenKeine'))}</label>
    <label class="schalter"><input type="radio" name="ekAModus" value="loeschen"> ${esc(t('einkauf.abtLoeschenAlle'))}</label>
    <div class="knoepfe"><button type="button" class="sek" data-aw="bearbZu">${esc(t('app.abbrechen'))}</button>
    <button type="button" class="gefahr" data-aw="wegJa" data-id="${esc(id)}">${esc(t('einkauf.vorgabeLoeschen'))}</button></div>`;
}

function klick(ev) {
  const k = ev.target.closest('[data-aw]');
  if (!k || !cfg) return;
  const d = k.dataset;
  switch (d.aw) {
    case 'zu': schliessen(); break;
    case 'wahl': schliessen(); cfg.wahl(d.wert); break;
    case 'stift': bearb = d.id; liste(); $('.ek-wbearb input', fenster())?.focus(); break;
    case 'bearbZu': bearb = null; liste(); break;
    case 'weg': loeschFrage(d.id); break;
    case 'wegJa': {
      const modus = $('input[name="ekAModus"]:checked', fenster())?.value ?? 'keine';
      cfg.loeschen(d.id, modus, $('#ekAWZiel', fenster()).value);
      if (cfg.wert === d.id) cfg.wert = '';
      bearb = null; cfg.geaendert?.(); liste();
      break;
    }
  }
}

function abschicken(ev) {
  ev.preventDefault();
  const f = ev.target;
  const art = f.dataset.awForm;
  const name = (art === 'neu' ? f.elements.neu : f.elements.name).value.trim();
  if (!name) return;
  if (art === 'neu') {
    const id = cfg.anlegen(name); // gibt es den Namen schon, ist es diese Abteilung
    schliessen(); cfg.wahl(id);
    return;
  }
  if (!cfg.umbenennen(f.dataset.id, name)) return liste(t('einkauf.abtNameSchon', { name }));
  bearb = null; cfg.geaendert?.(); liste();
}
