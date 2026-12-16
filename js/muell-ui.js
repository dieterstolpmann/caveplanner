// Baustein „Müllkalender“: nächste Abholungen mit Haken, spätere Termine, Hinweis über allen Seiten, Import, Testmodus.
import { t, datumTag, datumKurz, datumWochentag, monatUeberschrift } from './i18n.js';
import { speicher } from './speicher.js';
import { MIT_HAKEN, schluessel, plusTage, aufteilen, hinweise, leseTermine, mischeTermine } from './muell.js';
import { testStarten, testFortsetzen, testGemerkt, testBeenden, testTage, setzeTestTage } from './muell-ablage.js';
import { $, esc, ich, heute, name, zeichne, bestaetige, meldung } from './gemeinsam.js';
import { ICONS } from './icons.js';

let test = null; // Testmodus: die Kopie auf diesem Gerät, sonst null
let neuMalen = () => {}; // von der Hülle: Hinweise (und ggf. die Seite) neu zeichnen

const ablage = () => test ?? speicher.muell;
const daten = () => ablage().daten(); // null, solange die Datenbank noch lädt
const stichtag = () => (test ? plusTage(heute(), testTage()) : heute());
const werBinIch = () => speicher.meinePerson() ?? ich;
const stempel = () => {
  const d = new Date();
  return { von: werBinIch(), am: `${stichtag()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` };
};
const sorte = s => t('muell.sorte.' + s);
const tonne = s => `<span class="mu-tonne mu-${s}">${ICONS.muell}</span>`;
const wannText = d => (d === stichtag() ? t('muell.heute') : d === plusTage(stichtag(), 1) ? t('muell.morgen') : d === plusTage(stichtag(), -1) ? t('muell.gestern') : '');

// ---------- Seite ----------

const knopf = (aktion, key, feld, text, art) =>
  `<button type="button" class="${art} klein" data-aktion="${aktion}" data-termin="${esc(key)}" data-feld="${feld}">${esc(t(text))}</button>`;

const erledigt = (text, stand, key, feld, zuruecknehmbar) => `<div class="mu-stand"><span>${esc(t(text, { wer: name(stand.von) }))}
  <small class="leise">${esc(datumTag(stand.am.slice(0, 10)) + ', ' + stand.am.slice(11, 16))}</small></span>
  ${zuruecknehmbar ? knopf('mu-zurueck', key, feld, 'muell.zurueck', 'sek') : ''}</div>`;

function hakenTeil(termin, h) {
  const key = schluessel(termin);
  let html = '';
  if (h.raus) html += erledigt('muell.rausVon', h.raus, key, 'raus', !h.rein);
  else if (h.nicht) return erledigt('muell.nichtVon', h.nicht, key, 'nicht', true);
  else return `<div class="mu-knoepfe">${knopf('mu-haken', key, 'raus', 'muell.raus', 'prim')}${knopf('mu-haken', key, 'nicht', 'muell.nicht', 'sek')}</div>`;
  if (h.rein) html += erledigt('muell.reinVon', h.rein, key, 'rein', true);
  else if (termin.d <= stichtag()) html += `<div class="mu-knoepfe">${knopf('mu-haken', key, 'rein', 'muell.rein', 'prim')}</div>`;
  return html;
}

function karte(termin, haken) {
  const h = haken[schluessel(termin)] ?? {};
  const fertig = h.rein || (h.nicht && !h.raus);
  return `<section class="karte mu-karte${fertig ? ' mu-fertig' : ''}" data-termin="${esc(schluessel(termin))}">
    <div class="mu-kopf">${tonne(termin.s)}<div><b>${esc(sorte(termin.s))}</b>
    <span class="leise">${esc([wannText(termin.d), datumWochentag(termin.d)].filter(Boolean).join(' · '))}</span></div></div>
    ${MIT_HAKEN.has(termin.s) ? hakenTeil(termin, h) : ''}</section>`;
}

function spaeterListe(liste) {
  let html = '';
  let monat = '';
  for (const termin of liste) {
    const m = monatUeberschrift(termin.d);
    if (m !== monat) {
      if (monat) html += '</ul>';
      html += `<h3 class="monat">${esc(m)}</h3><ul class="karte mu-liste">`;
      monat = m;
    }
    html += `<li>${tonne(termin.s)}<span>${esc(datumWochentag(termin.d))}</span><b>${esc(sorte(termin.s))}</b></li>`;
  }
  return html + (monat ? '</ul>' : '');
}

const dateiFeld = '<input type="file" id="dateiMuell" accept=".csv,text/csv,text/comma-separated-values,text/plain" hidden>';

function streifen() {
  if (!test) return '';
  const k = (aktion, text) => `<button type="button" class="sek klein" data-aktion="${aktion}">${esc(t(text))}</button>`;
  return `<div class="ek-teststreifen mu-teststreifen" role="status"><span>${esc(t('muell.test.streifen', { datum: datumWochentag(stichtag()) }))}</span>
    <span class="mu-uhr">${k('mu-tag-zurueck', 'muell.test.zurueck')}${k('mu-tag-vor', 'muell.test.vor')}${k('mu-tag-heute', 'muell.heute')}${k('mu-test-ende', 'app.ftest.endeKurz')}</span></div>`;
}

function seite() {
  const d = daten();
  if (!d) return `<p class="leise mitte">${esc(t('muell.laedt'))}</p>`;
  if (!d.termine.length) {
    return streifen() + `<section class="karte"><h2>${esc(t('muell.leerTitel'))}</h2><p class="leise">${esc(t('muell.leerText'))}</p>
      <button type="button" class="prim breit" data-aktion="mu-import">${esc(t('muell.import'))}</button>${dateiFeld}</section>`;
  }
  const { aktuell, spaeter } = aufteilen(d.termine, d.haken, stichtag());
  let html = streifen();
  html += aktuell.length ? aktuell.map(x => karte(x, d.haken)).join('') : `<p class="leise mitte">${esc(t('muell.nichtsBald'))}</p>`;
  if (spaeter.length) html += `<h2 class="menueblock">${esc(t('muell.spaeter'))}</h2>` + spaeterListe(spaeter);
  else if (!aktuell.length) html += `<p class="leise mitte">${esc(t('muell.ende'))}</p>`;
  return html;
}

// Hinweis über allen anderen Seiten: ein Tipp darauf führt zum Müllkalender
function hinweisZeilen() {
  const d = daten();
  if (!d) return '';
  return hinweise(d.termine, d.haken, stichtag()).map(({ t: termin, art, wann }) =>
    `<button type="button" class="mu-hinweis mu-hinweis-${art}" data-bereich="muell">${tonne(termin.s)}<span>${test ? esc(t('muell.test.kurz')) + ' ' : ''}${
      esc(t(`muell.hinweis.${art}.${wann}`, { sorte: sorte(termin.s), datum: datumWochentag(termin.d) }))}</span></button>`).join('');
}

// ---------- Menü ----------

function einstellungen() {
  const d = daten();
  let html = `<section class="karte"><h2>${esc(t('muell.termine'))}</h2><p class="leise">${esc(!d ? t('muell.laedt') : !d.termine.length ? t('muell.leerTitel')
    : t('muell.umfang', { anzahl: d.termine.length, bis: datumKurz(d.termine[d.termine.length - 1].d) }))}</p>`;
  if (d?.importiert) html += `<p class="leise">${esc(t('muell.importiertVon', { wer: name(d.importiert.von), datum: datumKurz(d.importiert.am.slice(0, 10)) }))}</p>`;
  html += `<button type="button" class="sek breit" data-aktion="mu-import">${esc(t('muell.import'))}</button>${dateiFeld}</section>`;
  if (speicher.debug()) {
    const k = (aktion, text) => `<button type="button" class="sek testknopf" data-aktion="${aktion}">${esc(t(text))}</button>`;
    html += `<section class="karte"><div class="ek-menue">${test ? k('mu-test-an', 'muell.test.neu') + k('mu-test-ende', 'muell.test.ende') : k('mu-test-an', 'muell.test.an')}</div></section>`;
  }
  return html;
}

// ---------- Aktionen ----------

async function importiere(datei) {
  const d = daten();
  if (!d) return meldung(t('muell.import'), `<p>${esc(t('muell.laedt'))}</p>`);
  if (!werBinIch()) return meldung(t('muell.import'), `<p>${esc(t('muell.werBinIch'))}</p>`);
  const r = leseTermine(await datei.text());
  if (!r.termine.length || r.unbekannt.length || r.falsch.length) {
    const grund = r.unbekannt.length ? t('muell.importSpalte', { namen: r.unbekannt.join(', ') })
      : r.falsch.length ? t('muell.importDatum', { werte: r.falsch.slice(0, 3).join(', ') }) : t('muell.importLeer');
    return meldung(t('muell.import'), `<p>${esc(grund)}</p>`);
  }
  const frage = t('muell.importFrage', { anzahl: r.termine.length, von: datumKurz(r.termine[0].d), bis: datumKurz(r.termine[r.termine.length - 1].d) });
  if (!await bestaetige(t('muell.import'), `<p>${esc(frage)}</p>`, t('muell.importOk'))) return;
  ablage().setzeTermine(mischeTermine(daten().termine, r.termine), stempel());
  zeichne();
}

function setzeHaken(data, wert) {
  if (wert && !werBinIch()) return meldung(t('app.bereich.muell'), `<p>${esc(t('muell.werBinIch'))}</p>`);
  ablage().setzeHaken(data.termin, data.feld, wert ? stempel() : null);
  zeichne();
}

// ---------- Testmodus ----------

const kontoKennung = () => speicher.benutzer()?.email?.toLowerCase() ?? 'lokal';
const testGeaendert = () => neuMalen();

function testVerwerfen() { test = null; testBeenden(); }
const uhr = tage => { setzeTestTage(tage); zeichne(); };

export const muell = {
  id: 'muell',
  block: 'muell.block',
  zeichne: seite,
  hinweis: hinweisZeilen,
  einstellungen,
  marke: () => (test ? 'test' : ''),
  abonniere(f) { neuMalen = f; speicher.muell.beiAenderung(f); },
  testGemerkt,
  testEnde: testVerwerfen,
  testFortsetzen() { // Testmodus nach dem Neuladen weiterführen
    if (!speicher.debug() || !testGemerkt()) return;
    test = testFortsetzen(kontoKennung(), testGeaendert);
    if (!test) testBeenden();
  },
  aktionen: {
    'mu-haken': data => setzeHaken(data, true),
    'mu-zurueck': data => setzeHaken(data, false),
    'mu-import': () => $('#dateiMuell').click(),
    'mu-test-an': async () => {
      if (!await bestaetige(t('muell.test.anTitel'), `<p>${esc(t('muell.test.anText'))}</p>`, t('app.ftest.anJa'))) return;
      test = testStarten(speicher.muell.daten(), kontoKennung(), testGeaendert);
      zeichne();
    },
    'mu-test-ende': () => { testVerwerfen(); zeichne(); },
    'mu-tag-zurueck': () => uhr(testTage() - 1),
    'mu-tag-vor': () => uhr(testTage() + 1),
    'mu-tag-heute': () => uhr(0),
  },
  async aenderung(el) {
    if (el.id !== 'dateiMuell' || !el.files[0]) return;
    const datei = el.files[0];
    el.value = '';
    await importiere(datei);
  },
};
