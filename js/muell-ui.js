// Baustein „Müllkalender“: Restmüll-Zähler, nächste Abholungen zum Abhaken, spätere Termine, Hinweis über allen Seiten, Import, Testmodus.
import { t, datumTag, datumKurz, datumWochentag, monatUeberschrift } from './i18n.js';
import { speicher } from './speicher.js';
import {
  MIT_HAKEN, INKLUSIVE, schluessel, plusTage, aufteilen, hinweise, leseTermine, mischeTermine, rausAb, darfRaus, darfRein, restLeerungen, zaehlerStand,
} from './muell.js';
import { testStarten, testFortsetzen, testGemerkt, testBeenden, testTage, setzeTestTage } from './muell-ablage.js';
import { $, esc, ich, heute, name, zeichne, bestaetige, meldung } from './gemeinsam.js';
import { ICONS, ZURUECK } from './icons.js';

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

const wann = stand => datumTag(stand.am.slice(0, 10)) + ', ' + stand.am.slice(11, 16);
const daten_ = (key, feld) => `data-termin="${esc(key)}" data-feld="${feld}"`;

// kleines Symbol zum Zurücknehmen (mit Rückfrage)
const zurueck = (key, feld) => `<button type="button" class="mu-zurueck" data-aktion="mu-zurueck" ${daten_(key, feld)} aria-label="${esc(t('muell.zurueck'))}" title="${esc(t('muell.zurueck'))}">${ZURUECK}</button>`;
// Zeile mit Kreis zum Abhaken (wie in der Einkaufsliste); vor der Zeit gesperrt mit „ab …“
const offen = (key, feld, text, frei, ab) => `<button type="button" class="mu-wahl" data-aktion="mu-haken" ${daten_(key, feld)}${frei ? '' : ' disabled'}>
  <span class="mu-kreis"></span><span>${esc(t(text))}${frei ? '' : ` <small>${esc(t('muell.ab', { datum: datumWochentag(ab) }))}</small>`}</span></button>`;
const abgehakt = (art, text, stand) => `<div class="mu-wahl mu-${art}"><span class="mu-kreis"></span><span>${esc(t(text, { wer: name(stand.von) }))} <small class="leise">${esc(wann(stand))}</small></span></div>`;
const zeile = inhalt => `<div class="mu-zeile">${inhalt}</div>`;

// Ein Kreis je Karte: erst „Rausgestellt“, an seiner Stelle dann „Reingeholt“
function hakenTeil(termin, h) {
  const key = schluessel(termin);
  if (h.raus) {
    const vorher = `<div class="mu-vorher"><span>${esc(t('muell.rausVon', { wer: name(h.raus.von) }))} <small>${esc(wann(h.raus))}</small></span>${h.rein ? '' : zurueck(key, 'raus')}</div>`;
    return vorher + zeile(h.rein ? abgehakt('an', 'muell.reinVon', h.rein) + zurueck(key, 'rein')
      : offen(key, 'rein', 'muell.rein', darfRein(termin.d, stichtag()), termin.d));
  }
  if (h.nicht) return zeile(abgehakt('aus', 'muell.nichtVon', h.nicht) + zurueck(key, 'nicht'));
  const frei = darfRaus(termin.d, stichtag());
  return zeile(offen(key, 'raus', 'muell.raus', frei, rausAb(termin.d))
    + (frei ? `<button type="button" class="mu-nicht" data-aktion="mu-haken" ${daten_(key, 'nicht')}>${esc(t('muell.nicht'))}</button>` : ''));
}

function karte(termin, haken) {
  const h = haken[schluessel(termin)] ?? {};
  const fertig = h.rein || (h.nicht && !h.raus);
  return `<section class="karte mu-karte${fertig ? ' mu-fertig' : ''}" data-termin="${esc(schluessel(termin))}">
    <div class="mu-kopf">${tonne(termin.s)}<div><b>${esc(sorte(termin.s))}</b>
    <span class="leise">${esc([wannText(termin.d), datumWochentag(termin.d)].filter(Boolean).join(' · '))}</span></div></div>
    ${MIT_HAKEN.has(termin.s) ? hakenTeil(termin, h) : ''}</section>`;
}

const inklusiv = d => d.inklusive ?? INKLUSIVE;

// Ganz oben: Restmüll-Leerungen in diesem Jahr; grün, solange sie im Preis stecken, darüber rot
function zaehlerKarte(d) {
  const jahr = stichtag().slice(0, 4);
  const anzahl = zaehlerStand(d, jahr);
  const extra = anzahl - inklusiv(d);
  return `<section class="karte mu-zaehler${extra > 0 ? ' zuviel' : ''}"><span>${esc(t('muell.zaehler', { jahr }))}</span>
    <b>${esc(t('muell.zaehlerStand', { anzahl, frei: inklusiv(d) }))}</b>
    <span class="mu-extra">${esc(extra > 0 ? t('muell.zaehlerExtra', { anzahl: extra }) : t('muell.zaehlerFrei'))}</span></section>`;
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

// Test-Uhr: steht im Testmodus mit in der Kachel unter der Überschrift
function testLeiste() {
  if (!test) return '';
  const k = (aktion, text) => `<button type="button" class="sek klein" data-aktion="${aktion}">${esc(t(text))}</button>`;
  return `<div class="tk-zeile mu-uhr"><span class="tk-stand">${esc(t('muell.test.streifen', { datum: datumWochentag(stichtag()) }))}</span>
    <span class="tk-knoepfe">${k('mu-tag-zurueck', 'muell.test.zurueck')}${k('mu-tag-vor', 'muell.test.vor')}${k('mu-tag-heute', 'muell.heute')}</span></div>`;
}

function seite() {
  const d = daten();
  if (!d) return `<p class="leise mitte">${esc(t('muell.laedt'))}</p>`;
  if (!d.termine.length) {
    return `<section class="karte"><h2>${esc(t('muell.leerTitel'))}</h2><p class="leise">${esc(t('muell.leerText'))}</p>
      <button type="button" class="prim breit" data-aktion="mu-import">${esc(t('muell.import'))}</button>${dateiFeld}</section>`;
  }
  const { aktuell, spaeter } = aufteilen(d.termine, d.haken, stichtag());
  let html = zaehlerKarte(d);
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
  if (d) html += `<label for="muInklusive">${esc(t('muell.inklusive'))}</label><select id="muInklusive">${
    Array.from({ length: 27 }, (_, n) => `<option${n === inklusiv(d) ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
  if (d) {
    const jahr = stichtag().slice(0, 4);
    const anzahl = zaehlerStand(d, jahr);
    html += `<label for="muStand">${esc(t('muell.stand', { jahr }))}</label><select id="muStand">${
      Array.from({ length: Math.max(41, anzahl + 1) }, (_, n) => `<option${n === anzahl ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
  }
  if (d?.importiert) html += `<p class="leise">${esc(t('muell.importiertVon', { wer: name(d.importiert.von), datum: datumKurz(d.importiert.am.slice(0, 10)) }))}</p>`;
  html += `<button type="button" class="sek breit" data-aktion="mu-import">${esc(t('muell.import'))}</button>${dateiFeld}</section>`;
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

function setzeHaken(data) {
  if (!werBinIch()) return meldung(t('app.bereich.muell'), `<p>${esc(t('muell.werBinIch'))}</p>`);
  ablage().setzeHaken(data.termin, data.feld, stempel());
  zeichne();
}

async function nimmZurueck(data) {
  const stand = daten()?.haken[data.termin]?.[data.feld];
  if (!stand) return;
  const [d, s] = data.termin.split('_');
  const frage = t('muell.zurueckFrage', { was: t('muell.' + data.feld), sorte: sorte(s), datum: datumWochentag(d), wer: name(stand.von) });
  if (!await bestaetige(t('muell.zurueckTitel'), `<p>${esc(frage)}</p>`, t('muell.zurueck'))) return;
  ablage().setzeHaken(data.termin, data.feld, null);
  zeichne();
}

// Die Zahl der freien Leerungen gilt für alle: nur nach Rückfrage ändern
async function setzeInklusive(neu) {
  const alt = inklusiv(daten());
  if (neu !== alt && await bestaetige(t('muell.inklusive'), `<p>${esc(t('muell.inklusiveFrage', { alt, neu }))}</p>`, t('muell.inklusiveOk'))) ablage().setzeInklusive(neu);
  zeichne(); // bei „Abbrechen“ springt die Auswahl zurück
}

// Zähler von Hand richtigstellen: gemerkt wird der Unterschied zu den abgehakten Leerungen, neue Haken zählen also weiter
async function setzeStand(neu) {
  const jahr = stichtag().slice(0, 4);
  const alt = zaehlerStand(daten(), jahr);
  if (neu !== alt && await bestaetige(t('muell.standTitel'), `<p>${esc(t('muell.standFrage', { jahr, alt, neu }))}</p>`, t('muell.inklusiveOk'))) {
    ablage().setzeVorlauf(jahr, neu - restLeerungen(daten().haken, jahr));
  }
  zeichne();
}

// ---------- Testmodus ----------

const kontoKennung = () => speicher.benutzer()?.email?.toLowerCase() ?? 'lokal';
const testGeaendert = () => neuMalen();

const uhr = tage => { setzeTestTage(tage); zeichne(); };

export const muell = {
  id: 'muell',
  block: 'muell.block',
  zeichne: seite,
  hinweis: hinweisZeilen,
  einstellungen,
  marke: () => 'produktiv',
  abonniere(f) { neuMalen = f; speicher.muell.beiAenderung(f); },
  testLeiste,
  testGemerkt,
  testGespeichert: () => !!testFortsetzen(kontoKennung(), testGeaendert),
  testBereit: () => !!speicher.muell.daten(),
  testEin() {
    test ??= testFortsetzen(kontoKennung(), testGeaendert) ?? testStarten(speicher.muell.daten(), kontoKennung(), testGeaendert);
  },
  testAus() { test = null; },
  testEnde: () => testBeenden(),
  aktionen: {
    'mu-haken': data => setzeHaken(data),
    'mu-zurueck': data => nimmZurueck(data),
    'mu-import': () => $('#dateiMuell').click(),
    'mu-tag-zurueck': () => uhr(testTage() - 1),
    'mu-tag-vor': () => uhr(testTage() + 1),
    'mu-tag-heute': () => uhr(0),
  },
  async aenderung(el) {
    if (el.id === 'muInklusive') return setzeInklusive(Number(el.value));
    if (el.id === 'muStand') return setzeStand(Number(el.value));
    if (el.id !== 'dateiMuell' || !el.files[0]) return;
    const datei = el.files[0];
    el.value = '';
    await importiere(datei);
  },
};
