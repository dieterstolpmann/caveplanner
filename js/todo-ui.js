// Baustein „To-do“: Liste, Eintragen und Ändern, Abhaken, wichtige Aufgaben als Hinweis über allen Seiten mit „Später“, Testmodus.
import { t, datumTag, datumWochentag, namenListe } from './i18n.js';
import { speicher } from './speicher.js';
import {
  BALD, plusTage, wochentag, ersterTermin, abhaken, zuruecknehmen, verschieben, betrifft, ruht, dran, hinweise, einteilen, ruheBis, vorschlag, sauberWdh,
} from './todo.js';
import { testStarten, testFortsetzen, testGemerkt, testBeenden } from './todo-ablage.js';
import { testTage, setzeTestTage } from './muell-ablage.js';
import { $, esc, S, ich, heute, name, neueId, dlg, zeichne, geheZu, bestaetige, meldung } from './gemeinsam.js';
import { ZURUECK } from './icons.js';

const FILTER_KEY = 'cave.todo.filter';
const OFFEN_KEY = 'cave.todo.offen'; // welche Abschnitte („Später“, „Erledigt“) aufgeklappt sind, bleibt auf dem Gerät erhalten (auch nach einem Neustart)
const MAX_HINWEISE = 3;

let test = null; // Testmodus: die Kopie auf diesem Gerät, sonst null
let neuMalen = () => {}; // von der Hülle: Hinweise (und ggf. die Seite) neu zeichnen

const ablage = () => test ?? speicher.todo;
const daten = () => ablage().daten(); // null, solange die Datenbank noch lädt
const stichtag = () => (test ? plusTage(heute(), testTage()) : heute());
const uhrzeit = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const jetzt = () => `${stichtag()}T${uhrzeit()}`;
const werBinIch = () => speicher.meinePerson() ?? ich;
const finde = id => daten()?.find(a => a.id === id);
const nurMeine = () => localStorage.getItem(FILTER_KEY) === 'meine';

// ---------- Texte zu einer Aufgabe ----------

const wochentagName = i => t('todo.wtag.' + i);
function wdhText(w) {
  const werte = { n: w.n, tag: w.tag, wtag: w.wtag === undefined ? '' : wochentagName(w.wtag), nr: w.nr === undefined ? '' : t('todo.nr.' + w.nr), einheit: w.einheit ? t('todo.einheit.' + w.einheit, { n: w.n }) : '' };
  if (w.art === 'jahr') werte.datum = `${w.tag}. ${t('todo.monat.' + w.monat)}`;
  return t('todo.wdhText.' + w.art, werte);
}

function datumText(d) {
  if (d === stichtag()) return t('todo.heute');
  if (d === plusTage(stichtag(), 1)) return t('todo.morgen');
  if (d === plusTage(stichtag(), -1)) return t('todo.gestern');
  return datumWochentag(d);
}
const werText = a => (a.privat ? '🔒 ' + t('todo.privatKurz') : a.wer?.length ? namenListe(a.wer.map(name)) : t('todo.egal'));
const ruheText = r => (!r.bis ? t('todo.ruhtImmer') : t('todo.ruhtBis', { wann: r.bis.endsWith('T00:00') ? datumText(r.bis.slice(0, 10)) : r.bis.slice(11, 16) }));
const stempelText = s => datumTag(s.am.slice(0, 10)) + ', ' + s.am.slice(11, 16);

// ---------- Seite ----------

function zeile(a) {
  const ich_ = werBinIch();
  const r = ruht(a, ich_, jetzt()) ? a.ruht.alle ?? a.ruht[ich_] : null;
  const info = [a.faellig ? datumText(a.faellig) : '', werText(a), a.wdh ? '↻ ' + wdhText(a.wdh) : '', r ? '💤 ' + ruheText(r) : ''].filter(Boolean).join(' · ');
  return `<li class="td-zeile${a.faellig && a.faellig < stichtag() ? ' td-ueber' : ''}" data-id="${esc(a.id)}">
    <button type="button" class="td-haken" data-aktion="td-haken" data-id="${esc(a.id)}" aria-label="${esc(t('todo.erledigen', { text: a.text }))}"><span class="mu-kreis"></span></button>
    <button type="button" class="td-text" data-aktion="td-offen" data-id="${esc(a.id)}"><b>${a.wichtig ? `<span class="td-stern" title="${esc(t('todo.wichtig'))}">★</span> ` : ''}${esc(a.text)}</b><small>${esc(info)}</small></button>
    <button type="button" class="mu-zurueck" data-aktion="td-loeschen" data-id="${esc(a.id)}" aria-label="${esc(t('todo.loeschen'))}" title="${esc(t('todo.loeschen'))}">✕</button></li>`;
}

const liste = zeilen => `<ul class="karte td-liste">${zeilen}</ul>`;
const zugeklappt = new Set(['spaeter', 'erledigt']);
const gemerkt = () => { try { const w = JSON.parse(localStorage.getItem(OFFEN_KEY) ?? '[]'); return Array.isArray(w) ? w : []; } catch { return []; } };
const offene = new Set(gemerkt()); // aufgeklappte Abschnitte überstehen Neuzeichnen und Neustart

function abschnitt(art, anzahl, inhalt) {
  if (!anzahl) return '';
  const titel = esc(t('todo.gruppe.' + art));
  if (!zugeklappt.has(art)) return `<h2 class="menueblock td-kopf td-kopf-${art}">${titel}</h2>${liste(inhalt)}`;
  return `<details class="td-mehr" data-gruppe="${art}"${offene.has(art) ? ' open' : ''}><summary class="menueblock">${titel} (${anzahl})</summary>${liste(inhalt)}</details>`;
}

const fertigZeile = ({ a, stand }) => `<li class="td-zeile td-fertig" data-id="${esc(a.id)}"><span class="td-haken mu-an"><span class="mu-kreis"></span></span>
  <button type="button" class="td-text" data-aktion="td-offen" data-id="${esc(a.id)}"><b>${esc(a.text)}</b><small>${esc(t('todo.erledigtVon', { wer: name(stand.von), wann: stempelText(stand) }))}</small></button>
  <button type="button" class="mu-zurueck" data-aktion="td-zurueck" data-id="${esc(a.id)}" aria-label="${esc(t('todo.zurueck'))}" title="${esc(t('todo.zurueck'))}">${ZURUECK}</button>
  <button type="button" class="mu-zurueck" data-aktion="td-weg" data-id="${esc(a.id)}" aria-label="${esc(t('todo.loeschen'))}" title="${esc(t('todo.loeschen'))}">✕</button></li>`;

function seite() {
  const d = daten();
  if (!d) return `<p class="leise mitte">${esc(t('todo.laedt'))}</p>`;
  const meine = nurMeine();
  const f = (art, text) => `<button type="button" data-aktion="td-filter" data-wert="${art}" aria-pressed="${(art === 'meine') === meine}">${esc(t(text))}</button>`;
  const g = einteilen(meine ? d.filter(a => betrifft(a, werBinIch())) : d, stichtag());
  let html = `<div class="segment td-filter">${f('alle', 'todo.alle')}${f('meine', 'todo.meine')}</div>`;
  for (const art of ['ueber', 'heute', 'bald', 'irgendwann', 'spaeter']) html += abschnitt(art, g[art].length, g[art].map(zeile).join(''));
  if (!['ueber', 'heute', 'bald', 'irgendwann', 'spaeter'].some(x => g[x].length)) html += `<p class="leise mitte">${esc(t(d.length ? 'todo.allesErledigt' : 'todo.leer'))}</p>`;
  html += abschnitt('erledigt', g.erledigt.length, g.erledigt.map(fertigZeile).join(''));
  return html;
}

function nachZeichnen() {
  for (const el of document.querySelectorAll('.td-mehr')) {
    el.addEventListener('toggle', () => { if (el.open) offene.add(el.dataset.gruppe); else offene.delete(el.dataset.gruppe); localStorage.setItem(OFFEN_KEY, JSON.stringify([...offene])); });
  }
}

// Hinweis über allen anderen Seiten: wichtige Aufgaben, die mich angehen und nicht zurückgestellt sind
let alleHinweise = false;
function hinweisZeilen() {
  const d = daten();
  if (!d) return '';
  const h = hinweise(d, werBinIch(), jetzt());
  if (h.length <= MAX_HINWEISE) alleHinweise = false;
  const zeigen = alleHinweise ? h : h.slice(0, MAX_HINWEISE);
  const wann = a => (!a.faellig ? '' : a.faellig < stichtag() ? t('todo.hinweis.ueber') : datumText(a.faellig));
  return zeigen.map(a => `<button type="button" class="td-hinweis" data-aktion="td-hinweis" data-id="${esc(a.id)}"><span class="td-stern">★</span><span>${
    test ? esc(t('muell.test.kurz')) + ' ' : ''}${wann(a) ? `<small>${esc(wann(a))}:</small> ` : ''}${esc(a.text)}</span><span class="td-pfeil">›</span></button>`).join('')
    + (h.length > zeigen.length ? `<button type="button" class="td-weitere" data-aktion="td-weitere">${esc(t('todo.weitere', { n: h.length - zeigen.length }))}</button>` : '');
}

// ---------- „Später“ ----------

// Verschieben gibt einen neuen Termin, „Ausblenden“ lässt den Termin stehen. Beides gilt bei nicht privaten To-dos für alle.
function spaeterTeil(a) {
  const r = ruht(a, werBinIch(), jetzt()) ? a.ruht.alle ?? a.ruht[werBinIch()] : null;
  const k = wahl => `<button type="button" class="chip" data-aktion="td-ruhe" data-id="${esc(a.id)}" data-wahl="${wahl}">${esc(t('todo.ruhe.' + wahl))}</button>`;
  return `<label>${esc(t(a.privat ? 'todo.verschieben' : 'todo.verschiebenAlle'))}</label><div class="chips chips-zeile">${k('morgen')}${k('tage3')}${k('woche')}</div>
    <label for="tdBis">${esc(t('todo.verschiebenDatum'))}</label><input type="date" id="tdBis" data-id="${esc(a.id)}" min="${plusTage(stichtag(), 1)}">
    ${r ? `<p class="td-ruht">💤 ${esc(ruheText(r))} <button type="button" class="sek klein" data-aktion="td-wecken" data-id="${esc(a.id)}">${esc(t('todo.wecken'))}</button></p>`
    : `<label>${esc(t(a.privat ? 'todo.ausblenden' : 'todo.ausblendenAlle'))}</label><div class="chips chips-zeile">${uhrzeit() < '18:00' ? k('abend') : ''}${k('immer')}</div>`}`;
}

// Fenster zum Hinweis: erledigen, zurückstellen oder öffnen
function hinweisDialog(id) {
  const a = finde(id);
  if (!a) return;
  const info = [a.faellig ? datumText(a.faellig) : '', werText(a), a.wdh ? '↻ ' + wdhText(a.wdh) : ''].filter(Boolean).join(' · ');
  dlg.innerHTML = `<h2>★ ${esc(a.text)}</h2><p class="leise">${esc(info)}</p>
    <button type="button" class="prim breit" data-aktion="td-haken" data-id="${esc(a.id)}">${esc(t('todo.erledigt'))}</button>
    ${spaeterTeil(a)}
    <div class="knoepfe"><button type="button" class="sek" data-aktion="td-zu">${esc(t('app.abbrechen'))}</button>
    <button type="button" class="sek" data-aktion="td-offen" data-id="${esc(a.id)}">${esc(t('todo.aendern'))}</button></div>`;
  if (!dlg.open) dlg.showModal();
}

// ---------- Eintragen und Ändern ----------

let form = null; // was im offenen Formular gerade gewählt ist: { id, wer, wdh }

const optionen = (werte, wahl, text) => werte.map(v => `<option value="${v}"${String(v) === String(wahl) ? ' selected' : ''}>${esc(text(v))}</option>`).join('');
const reihe = (n, ab = 1) => Array.from({ length: n }, (_, i) => i + ab);

function wdhFelder() {
  const w = form.wdh;
  if (!w) return '';
  const wahl = (feld, werte, text) => `<select data-wdh="${feld}" aria-label="${esc(t('todo.feld.' + feld))}">${optionen(werte, w[feld], text)}</select>`;
  const abstand = () => wahl('n', reihe(12), n => t('todo.abstand.' + w.art, { n }));
  const felder = {
    tag: () => abstand(),
    woche: () => abstand() + wahl('wtag', reihe(7, 0), wochentagName),
    monatTag: () => abstand() + wahl('tag', reihe(31), v => t('todo.amTag', { tag: v })),
    monatWtag: () => abstand() + wahl('nr', [1, 2, 3, 4, -1], v => t('todo.nr.' + v)) + wahl('wtag', reihe(7, 0), wochentagName),
    jahr: () => `<p class="leise">${esc(t('todo.jahrHinweis'))}</p>`,
    nach: () => wahl('n', reihe(30), String) + wahl('einheit', ['tage', 'wochen', 'monate'], v => t('todo.einheit.' + v, { n: w.n })),
  };
  return `<div class="td-wdh">${felder[w.art]()}</div>`;
}

const chip = (aktion, wert, text, an) => `<button type="button" class="chip" data-aktion="${aktion}" data-wert="${esc(wert)}" aria-pressed="${an}">${esc(text)}</button>`;

const werChips = () => chip('td-wer', '', t('todo.egal'), !form.wer.length) + S.personen.map(p => chip('td-wer', p.id, p.name, form.wer.includes(p.id))).join('');

// „Wochenende“: der kommende Samstag (heute, wenn schon Wochenende ist)
const wochenende = () => (wochentag(stichtag()) >= 5 ? stichtag() : plusTage(stichtag(), 5 - wochentag(stichtag())));
const schnellDaten = () => [['', t('todo.ohne')], [stichtag(), t('todo.heute')], [plusTage(stichtag(), 1), t('todo.morgen')], [wochenende(), t('todo.wochenende')]];
const datumChips = wert => schnellDaten().map(([d, text]) => chip('td-datum', d, text, d === wert && (d !== '' || !wert))).join('');

// a: das To-do zum Ändern; bei `kopie` nur die Vorlage für ein neues
function formular(a, kopie = false) {
  const alt = kopie ? null : a;
  form = { id: alt?.id ?? null, wer: [...(a?.wer ?? [])], wdh: a?.wdh ? { ...vorschlag(a.wdh.art, a.faellig ?? stichtag()), ...a.wdh } : null };
  const datum = a?.faellig ?? '';
  const fertig = alt && !alt.wdh && alt.erledigt;
  const arten = ['', 'tag', 'woche', 'monatTag', 'monatWtag', 'jahr', 'nach'];
  dlg.innerHTML = `<h2>${esc(t(kopie ? 'todo.kopieNeu' : alt ? 'todo.aendern' : 'todo.neu'))}</h2>
    <form id="tdForm" autocomplete="off">
    <input type="text" id="tdText" maxlength="200" value="${esc(a?.text ?? '')}" placeholder="${esc(t('todo.was'))}" aria-label="${esc(t('todo.was'))}" enterkeyhint="done">
    <p class="fehler" id="tdFehler"></p>
    ${!alt || a.privat || alt.angelegt?.von === werBinIch() ? `<label class="schalter"><input type="checkbox" id="tdPrivat"${a?.privat ? ' checked' : ''}> <span>🔒 ${esc(t('todo.privat'))} <small class="leise">${esc(t('todo.privatHinweis'))}</small></span></label>` : ''}
    <label>${esc(t('todo.bisWann'))}</label><div class="chips chips-zeile" id="tdDatumChips">${datumChips(datum)}</div>
    <input type="date" id="tdDatum" value="${datum}" aria-label="${esc(t('todo.bisWann'))}">
    <div id="tdWerBlock"${a?.privat ? ' hidden' : ''}><label>${esc(t('todo.wer'))}</label><div class="chips chips-zeile" id="tdWer">${werChips()}</div></div>
    <label for="tdArt">${esc(t('todo.wiederholen'))}</label><select id="tdArt">${optionen(arten, form.wdh?.art ?? '', x => t('todo.art.' + (x || 'nie')))}</select>
    <div id="tdWdh">${wdhFelder()}</div>
    <label class="schalter"><input type="checkbox" id="tdWichtig"${a?.wichtig ? ' checked' : ''}> <span>★ ${esc(t('todo.wichtig'))} <small class="leise">${esc(t('todo.wichtigHinweis'))}</small></span></label>
    <div id="tdVorlaufBlock"><label for="tdVorlauf">${esc(t('todo.vorlauf'))}</label><select id="tdVorlauf">${optionen([0, 1, 2, 3, 7, 14], a?.vorlauf ?? 0, v => t('todo.vorlaufWert', { n: v }))}</select></div>
    ${alt && dran(alt, stichtag()) ? spaeterTeil(alt) : ''}
    ${alt ? `<div class="td-unten">${fertig ? `<button type="button" class="sek klein" data-aktion="td-zurueck" data-id="${esc(alt.id)}">${esc(t('todo.zurueck'))}</button>` : ''}
      <button type="button" class="sek klein" data-aktion="td-kopieren">${esc(t('todo.kopieren'))}</button>
      <button type="button" class="gefahr klein" data-aktion="td-loeschen" data-id="${esc(alt.id)}">${esc(t('todo.loeschen'))}</button></div>` : ''}
    <div class="knoepfe"><button type="button" class="sek" data-aktion="td-zu">${esc(t('app.abbrechen'))}</button>
    <button type="submit" class="prim">${esc(t('todo.speichern'))}</button></div></form>`;
  $('#tdForm').addEventListener('submit', ev => { ev.preventDefault(); speichere(); });
  zeigeVorlauf();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  if (!a) setTimeout(() => $('#tdText')?.focus(), 50);
}

// Der Vorlauf zählt nur bei wichtigen Aufgaben mit Termin
function zeigeVorlauf() {
  const block = $('#tdVorlaufBlock');
  if (block) block.hidden = !($('#tdWichtig').checked && ($('#tdDatum').value || form.wdh));
}

// Aus dem offenen Formular ein neues To-do machen, mit allem, was gerade darin steht. Ein vergangener Termin kommt nicht mit.
function kopiere() {
  const datum = $('#tdDatum').value;
  formular({
    text: $('#tdText').value, faellig: datum >= stichtag() ? datum : null, wer: form.wer, wdh: form.wdh,
    privat: !!$('#tdPrivat')?.checked, wichtig: $('#tdWichtig').checked, vorlauf: Number($('#tdVorlauf').value),
  }, true);
}

function setzeDatum(wert) {
  if ($('#tdDatum').value !== wert) $('#tdDatum').value = wert; // beim Tippen im Feld nicht dazwischenschreiben
  $('#tdDatumChips').innerHTML = datumChips(wert);
  zeigeVorlauf();
}

function speichere() {
  const text = $('#tdText').value.trim();
  if (!text) { $('#tdFehler').textContent = t('todo.textFehlt'); $('#tdText').focus(); return; }
  if (!werBinIch()) return meldung(t('app.bereich.todo'), `<p>${esc(t('todo.werBinIch'))}</p>`);
  const alt = form.id ? finde(form.id) : null;
  if (form.id && !alt) { dlg.close(); return meldung(t('app.bereich.todo'), `<p>${esc(t('todo.weg'))}</p>`); }
  const datum = $('#tdDatum').value || null;
  const wdh = sauberWdh(form.wdh);
  // „Jedes Jahr“ nimmt Tag und Monat aus dem Datum
  if (wdh?.art === 'jahr') { const [, m, d] = (datum ?? stichtag()).split('-').map(Number); Object.assign(wdh, { monat: m, tag: d }); }
  const wichtig = $('#tdWichtig').checked;
  const privat = !!$('#tdPrivat')?.checked;
  const felder = {
    privat,
    text,
    faellig: alt && datum === alt.faellig && JSON.stringify(sauberWdh(alt.wdh)) === JSON.stringify(wdh) ? datum
      : wdh ? ersterTermin(wdh, datum ?? stichtag()) : datum,
    wer: privat ? [] : S.personen.map(p => p.id).filter(id => form.wer.includes(id)),
    wichtig,
    vorlauf: wichtig ? Number($('#tdVorlauf').value) : 0,
    wdh,
  };
  if (!alt) ablage().neu({ id: neueId(), ...felder, angelegt: { von: werBinIch(), am: jetzt() }, erledigt: null, zuletzt: null, ruht: {} });
  else {
    // Neuer Termin oder neue Wichtigkeit: Zurückgestelltes meldet sich wieder
    if (alt.faellig !== felder.faellig || alt.wichtig !== felder.wichtig) felder.ruht = {};
    if (alt.plan && (alt.faellig !== felder.faellig || JSON.stringify(sauberWdh(alt.wdh)) !== JSON.stringify(wdh))) felder.plan = null;
    // Von „wiederholt“ auf „einmal“ und umgekehrt: der alte Erledigt-Stand passt nicht mehr
    if (!!alt.wdh !== !!wdh) Object.assign(felder, { erledigt: null, zuletzt: null });
    ablage().aendere(alt.id, felder);
  }
  // Liegt der Termin weiter weg, steht das To-do unter „Später“: aufklappen, sonst sähe es aus wie verschwunden
  if (felder.faellig > plusTage(stichtag(), BALD)) offene.add('spaeter');
  dlg.close();
  zeichne();
}

// ---------- Aktionen ----------

async function erledige(id) {
  const a = finde(id);
  if (!a || (a.erledigt && !a.wdh)) return;
  if (!werBinIch()) return meldung(t('app.bereich.todo'), `<p>${esc(t('todo.werBinIch'))}</p>`);
  if (dlg.open) dlg.close();
  const teil = abhaken(a, werBinIch(), jetzt());
  // Wiederholung vor der Zeit abgehakt: lieber nachfragen, sonst springt ein Fehlgriff unbemerkt weiter
  if (a.wdh && a.faellig > plusTage(stichtag(), 1)
    && !await bestaetige(t('todo.fruehTitel'), `<p>${esc(t('todo.fruehFrage', { text: a.text, datum: datumWochentag(a.faellig), neu: datumWochentag(teil.faellig) }))}</p>`, t('todo.erledigt'))) return;
  ablage().aendere(id, teil);
  zeichne();
}

function nimmZurueck(id) {
  const a = finde(id);
  if (!a || !(a.wdh ? a.zuletzt : a.erledigt)) return;
  if (dlg.open) dlg.close();
  ablage().aendere(id, zuruecknehmen(a));
  zeichne();
}

async function loesche(id) {
  const a = finde(id);
  if (!a) return;
  if (!await bestaetige(t('todo.loeschenTitel'), `<p>${esc(t(a.wdh ? 'todo.loeschenWdh' : 'todo.loeschenFrage', { text: a.text }))}</p>`, t('todo.loeschen'), true)) return;
  if (dlg.open) dlg.close();
  ablage().loesche(id);
  zeichne();
}

function stelleZurueck(id, wahl, datum) {
  if (!finde(id)) return;
  dlg.close();
  const bis = ruheBis(wahl, jetzt(), datum);
  if (wahl === 'abend' || wahl === 'immer') ablage().stelleZurueck(id, 'alle', { bis });
  else {
    const neu = bis.slice(0, 10);
    if (neu > plusTage(stichtag(), BALD)) offene.add('spaeter');
    ablage().aendere(id, verschieben(finde(id), neu, stichtag()));
  }
  zeichne();
}

// ✕ unter „Erledigt“: bei einer Wiederholung nur diesen Eintrag entfernen, sonst das To-do löschen
async function entferneErledigt(id) {
  const a = finde(id);
  if (!a?.wdh) return loesche(id);
  if (!await bestaetige(t('todo.loeschenTitel'), `<p>${esc(t('todo.loeschenStand', { text: a.text }))}</p>`, t('todo.loeschen'), true)) return;
  ablage().aendere(id, { zuletzt: null });
  zeichne();
}

// ---------- Testmodus ----------

const kontoKennung = () => speicher.benutzer()?.email?.toLowerCase() ?? 'lokal';
const testGeaendert = () => neuMalen();
const uhr = tage => { setzeTestTage(tage); zeichne(); };

// Test-Uhr in der Kachel unter der Überschrift (dieselbe wie beim Müllkalender)
function testLeiste() {
  if (!test) return '';
  const k = (aktion, text) => `<button type="button" class="sek klein" data-aktion="${aktion}">${esc(t(text))}</button>`;
  return `<div class="tk-zeile mu-uhr"><span class="tk-stand">${esc(t('muell.test.streifen', { datum: datumWochentag(stichtag()) }))}</span>
    <span class="tk-knoepfe">${k('td-tag-zurueck', 'muell.test.zurueck')}${k('td-tag-vor', 'muell.test.vor')}${k('td-tag-heute', 'muell.heute')}</span></div>`;
}

export const todo = {
  id: 'todo',
  zeichne: seite,
  nachZeichnen,
  hinweis: hinweisZeilen,
  neuKnopf: () => !!daten(),
  neu: () => formular(null),
  marke: () => 'produktiv',
  abonniere(f) { neuMalen = f; speicher.todo.beiAenderung(f); },
  testLeiste,
  testGemerkt,
  testGespeichert: () => !!testFortsetzen(kontoKennung(), testGeaendert),
  testBereit: () => !!speicher.todo.daten(),
  testEin() {
    test ??= testFortsetzen(kontoKennung(), testGeaendert) ?? testStarten(speicher.todo.daten(), kontoKennung(), testGeaendert);
  },
  testAus() { test = null; },
  testEnde: () => testBeenden(),
  aktionen: {
    'td-haken': data => erledige(data.id),
    'td-offen': data => { const a = finde(data.id); if (a) formular(a); },
    'td-zurueck': data => nimmZurueck(data.id),
    'td-loeschen': data => loesche(data.id),
    'td-weg': data => entferneErledigt(data.id),
    'td-zu': () => dlg.close(),
    'td-kopieren': () => kopiere(),
    'td-filter': data => { localStorage.setItem(FILTER_KEY, data.wert); zeichne(); },
    'td-hinweis': data => hinweisDialog(data.id),
    'td-weitere': () => { alleHinweise = true; neuMalen(); zeichne(); },
    'td-ruhe': data => stelleZurueck(data.id, data.wahl),
    'td-wecken': data => { dlg.close(); ablage().aendere(data.id, { ruht: {} }); zeichne(); },
    'td-wer': data => {
      const id = data.wert;
      form.wer = !id ? [] : form.wer.includes(id) ? form.wer.filter(x => x !== id) : [...form.wer, id];
      $('#tdWer').innerHTML = werChips();
    },
    'td-datum': data => setzeDatum(data.wert),
    'td-tag-zurueck': () => uhr(testTage() - 1),
    'td-tag-vor': () => uhr(testTage() + 1),
    'td-tag-heute': () => uhr(0),
  },
  aenderung(el) {
    if (el.id === 'tdBis') { if (el.value > stichtag()) stelleZurueck(el.dataset.id, 'datum', el.value); return; }
    if (!form || !dlg.open) return;
    if (el.id === 'tdDatum') setzeDatum(el.value);
    else if (el.id === 'tdWichtig') zeigeVorlauf();
    else if (el.id === 'tdPrivat') $('#tdWerBlock').hidden = el.checked;
    else if (el.id === 'tdArt') {
      form.wdh = el.value ? vorschlag(el.value, $('#tdDatum').value || stichtag()) : null;
      $('#tdWdh').innerHTML = wdhFelder();
      zeigeVorlauf();
    } else if (el.dataset?.wdh && form.wdh) {
      form.wdh[el.dataset.wdh] = el.dataset.wdh === 'einheit' ? el.value : Number(el.value);
      if (el.dataset.wdh === 'n' && form.wdh.art === 'nach') $('#tdWdh').innerHTML = wdhFelder(); // Einzahl/Mehrzahl der Einheit
    }
  },
};
