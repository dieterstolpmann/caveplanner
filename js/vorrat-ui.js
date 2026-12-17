// Baustein „Vorrat“ (Notvorrat): Soll-Liste mit Bestand, „Fehlt“, „Bald verbrauchen“, Artikel pflegen, Liste importieren, Testmodus.
import { t } from './i18n.js';
import { speicher } from './speicher.js';
import {
  zahl, runde, leseDatum, datumKurz, chargen, ist, fehlt, zustand, baldListe, gruppiert, leseListe, neueArtikel,
} from './vorrat.js';
import { testStarten, testFortsetzen, testGemerkt, testBeenden } from './vorrat-ablage.js';
import { $, esc, heute, neueId, dlg, zeichne, bestaetige, meldung } from './gemeinsam.js';

const ANSICHT_KEY = 'cave.vorrat.ansicht';
const ORT_KEY = 'cave.vorrat.ort'; // zuletzt benutzter Lagerort, als Vorgabe
const ANSICHTEN = ['alle', 'fehlt', 'bald'];

let test = null; // Testmodus: die Kopie auf diesem Gerät, sonst null
let neuMalen = () => {};
let offenId = null; // Artikel, dessen Fenster gerade offen ist

const ablage = () => test ?? speicher.vorrat;
const daten = () => ablage().daten(); // null, solange die Datenbank noch lädt
const finde = id => daten()?.find(a => a.id === id);
const ansicht = () => (ANSICHTEN.includes(localStorage.getItem(ANSICHT_KEY)) ? localStorage.getItem(ANSICHT_KEY) : 'alle');

const zahlText = n => String(n).replace('.', ',');
const menge = (n, einheit) => `${zahlText(n)} ${einheit ?? ''}`.trim();
const mhdText = mhd => (!mhd ? t('vorrat.ohneDatum') : t(zustand(mhd, heute()) === 'abgelaufen' ? 'vorrat.abgelaufen' : 'vorrat.bis', { datum: datumKurz(mhd) }));
const verschiedene = feld => [...new Set((daten() ?? []).flatMap(a => (feld === 'ort' ? chargen(a).map(c => c.ort) : [a[feld]])).filter(Boolean))].sort((a, b) => a.localeCompare(b));
const optionen = werte => werte.map(w => `<option value="${esc(w)}">`).join('');
const datalist = (id, werte) => `<datalist id="${id}">${optionen(werte)}</datalist>`;
// Lagerorte: nur die, die gerade im Bestand vorkommen (ein nicht mehr benutzter verschwindet von selbst)
const orte = () => verschiedene('ort');
const gleichOrt = (x, y) => x.localeCompare(y, 'de', { sensitivity: 'base' }) === 0;
const passenderOrt = text => orte().find(o => gleichOrt(o, text)) ?? text; // „keller“ wird zu „Keller“

// ---------- Seite ----------

function artikelZeile(a) {
  const f = fehlt(a);
  const erstes = chargen(a).find(c => c.mhd);
  const z = erstes ? zustand(erstes.mhd, heute()) : '';
  const info = [t('vorrat.istVonSoll', { ist: zahlText(ist(a)), soll: menge(a.soll, a.einheit) }), erstes ? mhdText(erstes.mhd) : '', a.ohneKochen ? t('vorrat.ohneKochenKurz') : '', a.notiz].filter(Boolean).join(' · ');
  return `<li class="vr-zeile${z ? ' vr-' + z : ''}"><button type="button" class="td-text" data-aktion="vr-offen" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><small>${esc(info)}</small></button>
    <span class="vr-stand ${f ? 'vr-fehlt' : 'vr-da'}">${f ? esc(t('vorrat.fehltKurz', { n: zahlText(f) })) : '✓'}</span></li>`;
}

const gruppen = artikel => gruppiert(artikel).map(([g, liste]) =>
  `<h2 class="menueblock">${esc(g || t('vorrat.ohneGruppe'))}</h2><ul class="karte td-liste">${liste.map(artikelZeile).join('')}</ul>`).join('');

function baldZeile({ a, c, z }) {
  const info = [menge(c.menge, a.einheit), mhdText(c.mhd), c.ort].filter(Boolean).join(' · ');
  return `<li class="vr-zeile vr-${z}"><button type="button" class="td-text" data-aktion="vr-offen" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><small>${esc(info)}</small></button>
    <button type="button" class="sek klein" data-aktion="vr-weniger" data-id="${esc(a.id)}" data-charge="${esc(c.id)}">${esc(t('vorrat.verbraucht'))}</button></li>`;
}

function seite() {
  const d = daten();
  if (!d) return `<p class="leise mitte">${esc(t('vorrat.laedt'))}</p>`;
  if (!d.length) return `<p class="leise mitte">${esc(t('vorrat.leer'))}</p>`;
  const art = ansicht();
  const luecken = d.filter(a => fehlt(a) > 0);
  const bald = baldListe(d, heute());
  const knopf = (x, text) => `<button type="button" data-aktion="vr-ansicht" data-wert="${x}" aria-pressed="${x === art}">${esc(text)}</button>`;
  let html = `<div class="segment td-filter">${knopf('alle', t('vorrat.ansicht.alle'))}${knopf('fehlt', t('vorrat.ansicht.fehlt', { n: luecken.length }))}${knopf('bald', t('vorrat.ansicht.bald', { n: bald.length }))}</div>`;
  if (art === 'alle') html += gruppen(d);
  else if (art === 'fehlt') html += luecken.length ? gruppen(luecken) : `<p class="leise mitte">${esc(t('vorrat.nichtsFehlt'))}</p>`;
  else html += bald.length ? `<ul class="karte td-liste">${bald.map(baldZeile).join('')}</ul>` : `<p class="leise mitte">${esc(t('vorrat.nichtsBald'))}</p>`;
  return html;
}

// ---------- Fenster zu einem Artikel: Bestand ----------

const kopfText = a => [t('vorrat.istVonSoll', { ist: zahlText(ist(a)), soll: menge(a.soll, a.einheit) }), a.notiz].filter(Boolean).join(' · ');

function chargenListe(a) {
  const l = chargen(a);
  if (!l.length) return `<p class="leise">${esc(t('vorrat.nochNichts'))}</p>`;
  return `<ul class="td-liste">${l.map(c => `<li class="vr-zeile${zustand(c.mhd, heute()) ? ' vr-' + zustand(c.mhd, heute()) : ''}">
    <span class="td-text"><b>${esc(menge(c.menge, a.einheit))}</b><small>${esc([mhdText(c.mhd), c.ort].filter(Boolean).join(' · '))}</small></span>
    <button type="button" class="sek klein vr-pm" data-aktion="vr-weniger" data-id="${esc(a.id)}" data-charge="${esc(c.id)}" aria-label="${esc(t('vorrat.einsWeniger'))}" title="${esc(t('vorrat.einsWeniger'))}">−</button>
    <button type="button" class="sek klein vr-pm" data-aktion="vr-mehr" data-id="${esc(a.id)}" data-charge="${esc(c.id)}" aria-label="${esc(t('vorrat.einsMehr'))}" title="${esc(t('vorrat.einsMehr'))}">+</button>
    <button type="button" class="mu-zurueck" data-aktion="vr-charge-weg" data-id="${esc(a.id)}" data-charge="${esc(c.id)}" aria-label="${esc(t('vorrat.entfernen'))}" title="${esc(t('vorrat.entfernen'))}">✕</button></li>`).join('')}</ul>`;
}

// Vorgabe fürs Feld: der zuletzt benutzte Ort, aber nur solange noch etwas dort liegt
const ortVorgabe = () => orte().find(o => gleichOrt(o, localStorage.getItem(ORT_KEY) ?? '')) ?? '';

// Der Browser zeigt bei gefülltem Feld nur Orte, die zum Text passen. Damit beim Antippen alle Orte erscheinen,
// leert sich das Feld beim Antippen (der alte Ort steht als Hinweis darin) und kommt zurück, wenn nichts getippt wurde.
let ortAlt = '';
let ortGetippt = false;
function ortFeldVorbereiten() {
  const f = $('#vrOrt');
  f.addEventListener('focus', () => { ortAlt = f.value; ortGetippt = false; f.placeholder = ortAlt; f.value = ''; });
  f.addEventListener('input', () => { ortGetippt = true; });
  f.addEventListener('blur', () => { if (!ortGetippt) f.value = ortAlt; f.placeholder = ''; });
}
const ortWert = () => {
  const f = $('#vrOrt');
  return (ortGetippt || f.value || document.activeElement !== f ? f.value : ortAlt).trim();
};

function artikelDialog(id) {
  const a = finde(id);
  if (!a) return;
  offenId = id;
  dlg.innerHTML = `<h2 tabindex="-1" autofocus>${esc(a.name)}</h2><p class="leise" id="vrKopf">${esc(kopfText(a))}</p>
    <form id="vrDazu" autocomplete="off">
    <div class="vr-felder"><div><label for="vrMenge">${esc(t('vorrat.menge'))}</label><div class="vr-mengenfeld"><button type="button" class="sek klein vr-pm" data-aktion="vr-menge-minus" aria-label="${esc(t('vorrat.einsWeniger'))}">−</button><input type="text" id="vrMenge" inputmode="decimal" value="${esc(zahlText(fehlt(a) || 1))}"><button type="button" class="sek klein vr-pm" data-aktion="vr-menge-plus" aria-label="${esc(t('vorrat.einsMehr'))}">+</button></div></div>
    <div><label for="vrMhd">${esc(t('vorrat.haltbarBis'))}</label><input type="text" id="vrMhd" inputmode="numeric" placeholder="${esc(t('vorrat.haltbarBeispiel'))}"></div></div>
    <p class="leise" id="vrMhdText">${esc(t('vorrat.haltbarHinweis'))}</p>
    <label for="vrOrt">${esc(t('vorrat.ort'))}</label><input type="text" id="vrOrt" list="vrOrte" maxlength="40" value="${esc(ortVorgabe())}">${datalist('vrOrte', orte())}
    <p class="fehler" id="vrFehler"></p>
    <button type="submit" class="prim breit">${esc(t('vorrat.dazu'))}</button>
    <p class="leise" id="vrMehrere">${esc(t('vorrat.mehrereDaten'))}</p></form>
    <h3>${esc(t('vorrat.imVorrat'))}</h3><div id="vrChargen">${chargenListe(a)}</div>
    <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-aendern" data-id="${esc(a.id)}">${esc(t('vorrat.artikelAendern'))}</button>
    <button type="button" class="sek" data-aktion="vr-zu">${esc(t('vorrat.fertig'))}</button></div>`;
  $('#vrDazu').addEventListener('submit', ev => { ev.preventDefault(); legeDazu(); });
  ortFeldVorbereiten();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

// Nur Kopf und Bestand nachführen, damit beim Tippen nichts verloren geht (auch bei Änderungen von anderen Geräten)
function aktualisiereDialog() {
  if (!dlg.open || !offenId || !$('#vrChargen')) return;
  const a = finde(offenId);
  if (!a) return;
  $('#vrKopf').textContent = kopfText(a);
  $('#vrChargen').innerHTML = chargenListe(a);
  $('#vrOrte').innerHTML = optionen(orte());
}

function legeDazu() {
  const a = finde(offenId);
  if (!a) return;
  const n = zahl($('#vrMenge').value);
  const mhd = leseDatum($('#vrMhd').value);
  const fehler = !n ? 'vorrat.mengeFehlt' : mhd === undefined ? 'vorrat.datumFalsch' : '';
  $('#vrFehler').textContent = fehler ? t(fehler) : '';
  if (fehler) return;
  const ort = passenderOrt(ortWert());
  localStorage.setItem(ORT_KEY, ort);
  // Gleiches Datum am gleichen Ort: zusammenzählen statt eine zweite Zeile anzulegen
  const gleich = chargen(a).find(c => c.mhd === mhd && c.ort === ort);
  const rest = runde(Math.max(0, fehlt(a) - n));
  ablage().setzeCharge(a.id, gleich?.id ?? neueId(), { menge: runde(n + (gleich?.menge ?? 0)), mhd, ort });
  $('#vrMhd').value = '';
  $('#vrMenge').value = zahlText(rest || 1);
  $('#vrOrt').value = ort;
  ortAlt = ort; ortGetippt = false;
  zeigeDatum('');
  $('#vrMhd').focus(); // gleich die nächste Lieferung mit anderem Datum eintragen
}

// Unter dem Feld steht sofort, wie die Eingabe verstanden wird
function zeigeDatum(text) {
  const mhd = leseDatum(text);
  $('#vrMhdText').textContent = mhd === undefined ? t('vorrat.datumFalsch') : mhd ? mhdText(mhd) : t('vorrat.haltbarHinweis');
}

function mehr(id, cid) {
  const c = finde(id)?.chargen?.[cid];
  if (c) ablage().setzeCharge(id, cid, { ...c, menge: runde(c.menge + 1) });
}

// − und + am Mengenfeld: um 1 hoch oder herunter, nie auf oder unter null
function mengeAendern(schritt) {
  const f = $('#vrMenge');
  const neu = runde((zahl(f.value) ?? 0) + schritt);
  if (neu > 0) f.value = zahlText(neu);
}

function weniger(id, cid) {
  const c = finde(id)?.chargen?.[cid];
  if (!c) return;
  const rest = runde(c.menge - 1);
  ablage().setzeCharge(id, cid, rest > 0 ? { ...c, menge: rest } : null);
}

// ---------- Artikel anlegen und ändern ----------

function formular(a) {
  offenId = null;
  dlg.innerHTML = `<h2${a ? ' tabindex="-1" autofocus' : ''}>${esc(t(a ? 'vorrat.artikelAendern' : 'vorrat.neu'))}</h2><form id="vrForm" autocomplete="off">
    <label for="vrName">${esc(t('vorrat.name'))}</label><input type="text" id="vrName" maxlength="60" value="${esc(a?.name ?? '')}">
    <label for="vrGruppe">${esc(t('vorrat.gruppe'))}</label><input type="text" id="vrGruppe" list="vrGruppen" maxlength="60" value="${esc(a?.gruppe ?? '')}">${datalist('vrGruppen', verschiedene('gruppe'))}
    <div class="vr-felder"><div><label for="vrSoll">${esc(t('vorrat.soll'))}</label><input type="text" id="vrSoll" inputmode="decimal" value="${a ? esc(zahlText(a.soll)) : ''}"></div>
    <div><label for="vrEinheit">${esc(t('vorrat.einheit'))}</label><input type="text" id="vrEinheit" list="vrEinheiten" maxlength="30" value="${esc(a?.einheit ?? '')}">${datalist('vrEinheiten', verschiedene('einheit'))}</div></div>
    <label for="vrNotiz">${esc(t('vorrat.notiz'))}</label><input type="text" id="vrNotiz" maxlength="120" value="${esc(a?.notiz ?? '')}">
    <label class="schalter"><input type="checkbox" id="vrOhneKochen"${a?.ohneKochen ? ' checked' : ''}> <span>${esc(t('vorrat.ohneKochen'))}</span></label>
    <p class="fehler" id="vrFehler"></p>
    ${a ? `<div class="td-unten"><button type="button" class="gefahr klein" data-aktion="vr-loeschen" data-id="${esc(a.id)}">${esc(t('vorrat.loeschen'))}</button></div>` : ''}
    <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-zu">${esc(t('app.abbrechen'))}</button>
    <button type="submit" class="prim">${esc(t('vorrat.speichern'))}</button></div></form>`;
  $('#vrForm').addEventListener('submit', ev => { ev.preventDefault(); speichere(a?.id); });
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function speichere(id) {
  const name = $('#vrName').value.trim();
  const soll = zahl($('#vrSoll').value);
  const fehler = !name ? 'vorrat.nameFehlt' : soll === null ? 'vorrat.sollFehlt' : '';
  if (fehler) { $('#vrFehler').textContent = t(fehler); return; }
  const felder = {
    name, soll, gruppe: $('#vrGruppe').value.trim(), einheit: $('#vrEinheit').value.trim(), notiz: $('#vrNotiz').value.trim(), ohneKochen: $('#vrOhneKochen').checked,
  };
  if (id && finde(id)) ablage().aendere(id, felder);
  else ablage().neu([{ id: neueId(), nr: Math.max(0, ...daten().map(a => a.nr ?? 0)) + 1, ...felder, chargen: {} }]);
  dlg.close();
  zeichne();
}

async function loesche(id) {
  const a = finde(id);
  if (!a || !await bestaetige(t('vorrat.loeschenTitel'), `<p>${esc(t('vorrat.loeschenFrage', { name: a.name }))}</p>`, t('vorrat.loeschen'), true)) return;
  if (dlg.open) dlg.close();
  ablage().loesche(id);
  zeichne();
}

// ---------- Menü: Soll-Liste importieren ----------

const einstellungen = () => `<section class="karte"><h2>${esc(t('vorrat.import'))}</h2><p class="leise">${esc(t('vorrat.importHinweis'))}</p>
  <button type="button" class="sek breit" data-aktion="vr-import"${daten() ? '' : ' disabled'}>${esc(t('vorrat.importKnopf'))}</button>
  <input type="file" id="vrDatei" accept=".csv,.txt,text/csv,text/plain" hidden></section>`;

async function importiere(datei) {
  const gelesen = leseListe(await datei.text());
  if (!gelesen.length) return meldung(t('vorrat.import'), `<p>${esc(t('vorrat.importNichts'))}</p>`);
  const neu = neueArtikel(daten(), gelesen, neueId);
  if (!neu.length) return meldung(t('vorrat.import'), `<p>${esc(t('vorrat.importAllesDa', { n: gelesen.length }))}</p>`);
  if (!await bestaetige(t('vorrat.import'), `<p>${esc(t('vorrat.importFrage', { neu: neu.length, da: gelesen.length - neu.length }))}</p>`, t('vorrat.importOk'))) return;
  ablage().neu(neu);
  zeichne();
}

// ---------- Testmodus ----------

const kontoKennung = () => speicher.benutzer()?.email?.toLowerCase() ?? 'lokal';
const testGeaendert = () => neuMalen();

export const vorrat = {
  id: 'vorrat',
  zeichne: seite,
  block: 'vorrat.block',
  einstellungen,
  neuKnopf: () => !!daten(),
  neu: () => formular(null),
  marke: () => 'produktiv',
  abonniere(f) {
    neuMalen = () => { aktualisiereDialog(); f(); };
    speicher.vorrat.beiAenderung(neuMalen);
  },
  testGemerkt,
  testGespeichert: () => !!testFortsetzen(kontoKennung(), testGeaendert),
  testBereit: () => !!speicher.vorrat.daten(),
  testEin() {
    test ??= testFortsetzen(kontoKennung(), testGeaendert) ?? testStarten(speicher.vorrat.daten(), kontoKennung(), testGeaendert);
  },
  testAus() { test = null; },
  testEnde: () => testBeenden(),
  aktionen: {
    'vr-ansicht': data => { localStorage.setItem(ANSICHT_KEY, data.wert); zeichne(); },
    'vr-offen': data => artikelDialog(data.id),
    'vr-weniger': data => weniger(data.id, data.charge),
    'vr-mehr': data => mehr(data.id, data.charge),
    'vr-menge-minus': () => mengeAendern(-1),
    'vr-menge-plus': () => mengeAendern(1),
    'vr-charge-weg': data => ablage().setzeCharge(data.id, data.charge, null),
    'vr-aendern': data => { const a = finde(data.id); if (a) formular(a); },
    'vr-loeschen': data => loesche(data.id),
    'vr-zu': () => dlg.close(),
    'vr-import': () => $('#vrDatei').click(),
  },
  eingabe(el) { if (el.id === 'vrMhd') zeigeDatum(el.value); },
  async aenderung(el) {
    if (el.id === 'vrDatei' && el.files[0]) { await importiere(el.files[0]); el.value = ''; }
  },
};
