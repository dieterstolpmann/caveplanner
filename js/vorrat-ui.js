// Baustein „Vorrat“ (Notvorrat): Soll-Liste mit Bestand, „Fehlt“, „Bald verbrauchen“, Artikel pflegen, Testmodus.
import { t, locale, alleFassungen } from './i18n.js';
import { speicher } from './speicher.js';
import {
  zahl, runde, leseDatum, datumKurz, chargen, ist, fehlt, faktor, leseGroesse, groesseText, zustand, baldListe, gruppiert, ortUmbenennen, eineEntnehmen, imVorrat, zuName, anzahlAus, altesRaus, rotiere,
} from './vorrat.js';
import { aufEinkaufsliste, vorgabenListe, vorgabeSichern } from './einkauf-ui.js';
import { normalform, vorschlaege } from './einkauf.js';
import { stabil } from './einkauf-sync.js';
import { testStarten, testFortsetzen, testGemerkt, testBeenden } from './vorrat-ablage.js';
import { $, esc, heute, neueId, dlg, zeichne, bestaetige } from './gemeinsam.js';

const ANSICHT_KEY = 'cave.vorrat.ansicht';
const ORT_KEY = 'cave.vorrat.ort'; // zuletzt benutzter Lagerort, als Vorgabe
const ANSICHTEN = ['alle', 'fehlt', 'bald'];

let test = null; // Testmodus: die Kopie auf diesem Gerät, sonst null
let neuMalen = () => {};
let offenId = null; // Artikel, dessen Fenster gerade offen ist
let dazu = { cid: null, nach: 'zu' }; // Formular: cid = Zeile, die geändert wird (sonst neu); nach = was danach kommt: 'zu' | 'artikel' | 'rundgang-weiter' | 'rundgang-bleib'
let stammId = null; // Artikel, dessen Name/Soll gerade geändert wird (danach zurück zu seinem Fenster)
let rot = null; // Rotieren von der Einkaufsliste aus: { ids, id, menge, fertig, rausSelbst }
let rundgang = null; // { ids, pos, form }: die Artikel, die gerade der Reihe nach durchgegangen werden
let toastZeit = 0;
let suche = ''; // Suchtext oben auf der Seite (bleibt beim Neuzeichnen stehen)
let jahr = ''; // Filter nach Ablaufjahr („2027“), leer = aus; gilt bis zum Neustart der App

// Knöpfe in den Vorrat-Fenstern nehmen dem Eingabefeld beim Drücken nicht den Fokus. Sonst schreibt das Datumsfeld seinen Text um,
// das Fenster wird höher (Tastatur weg) und der Knopf springt unter dem Finger weg: der erste Tipp ginge ins Leere.
dlg.addEventListener('mousedown', ev => { if (ev.target.closest?.('button') && dlg.querySelector('#vrDazu, #vrForm, #vrOrtForm, #vrEinkaufForm, #vrRotForm')) ev.preventDefault(); });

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
const gleichOrt = (x, y) => x.localeCompare(y, locale(), { sensitivity: 'base' }) === 0;
const passenderOrt = text => ortAuswahl().find(o => gleichOrt(o, text)) ?? text; // „keller“ wird zu „Keller“
// Auswahl unter dem Feld: der Standardort und alles, was gerade im Bestand liegt
// Vorgabe, solange kein anderer Ort benutzt wird: „Vorratsraum“ bzw. „Storeroom“; ein schon benutzter gewinnt, egal in welcher Sprache
const standardOrt = () => orte().find(o => alleFassungen('vorrat.standardOrt').some(n => gleichOrt(o, n))) ?? t('vorrat.standardOrt');
const ortAuswahl = () => [...new Set([standardOrt(), ...orte()])].sort((a, b) => a.localeCompare(b, locale()));
const ortKnoepfe = () => ortAuswahl().map(o => `<button type="button" class="sek klein" data-aktion="vr-ort" data-wert="${esc(o)}">${esc(o)}</button>`).join('');

// Eine Vorgabe wurde umbenannt oder ersetzt: verknüpfte und gleichnamige Artikel ziehen mit
export function vorratUmbenennen(altKey, altName, neuKey, neuName) {
  const v = speicher.vorrat;
  for (const a of v?.daten() ?? []) {
    const gleich = normalform(a.name) === normalform(altName);
    if (a.vorgabe !== altKey && !(gleich && !a.vorgabe)) continue;
    v.aendere(a.id, { vorgabe: neuKey, ...(gleich ? { name: neuName } : {}) });
  }
}

// Für die Einkaufsliste: was von einem gerade eingetragenen Artikel noch im Vorrat liegt („“ = nichts oder noch nicht geladen)
export function vorratHinweis(name) {
  const treffer = imVorrat(daten() ?? [], name, vorgabenListe());
  return treffer.slice(0, 3).map(a => {
    const erste = chargen(a).find(c => c.mhd);
    return [`${a.name}: ${menge(ist(a), a.einheit)}`, erste ? mhdText(erste.mhd) : ''].filter(Boolean).join(', ');
  }).join(' · ') + (treffer.length > 3 ? ' · …' : '');
}

// Für die Einkaufsliste: die Vorrats-Artikel, in die ein gekaufter Eintrag gehört (verknüpft oder gleicher Name)
export const vorratTreffer = name => zuName(daten() ?? [], vorgabenListe(), name);
// So heißt der Artikel auf der Einkaufsliste (verknüpfte Vorgabe, sonst der eigene Name)
const einkaufName = a => vorgabenListe()[a.vorgabe]?.name ?? a.name;
// Antippbare Vorschläge aus der Vorgabenliste (ohne den, der schon genau so im Feld steht)
const vorgabeChips = (text, aktion) => vorschlaege(vorgabenListe(), text, 6).filter(n => normalform(n) !== normalform(text))
  .map(n => `<button type="button" class="sek klein" data-aktion="${aktion}" data-wert="${esc(n)}">${esc(n)}</button>`).join('');

// ---------- Seite ----------

function artikelZeile(a, erstes = chargen(a).find(c => c.mhd)) {
  const f = fehlt(a);
  const u = runde(ist(a) - (a.soll ?? 0)); // mehr als nötig da
  const z = erstes ? zustand(erstes.mhd, heute()) : '';
  const orteHier = [...new Set(chargen(a).map(c => c.ort).filter(Boolean))].join(', ');
  const info = [t('vorrat.istVonSoll', { ist: zahlText(ist(a)), soll: menge(a.soll, a.einheit) }), orteHier, erstes ? mhdText(erstes.mhd) : '', a.ohneKochen ? t('vorrat.ohneKochenKurz') : '', a.notiz].filter(Boolean).join(' · ');
  return `<li class="vr-zeile${z ? ' vr-' + z : ''}${f ? ' vr-luecke' : u > 0 ? ' vr-ueber' : ''}"><button type="button" class="td-text" data-aktion="vr-offen" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><small>${esc(info)}</small></button>
    <span class="vr-stand ${f ? 'vr-fehlt' : u > 0 ? 'vr-plus' : 'vr-da'}">${f ? esc(t('vorrat.fehltKurz', { n: zahlText(f) })) : u > 0 ? esc(t('vorrat.uebrigKurz', { n: zahlText(u) })) : '✓'}</span>
    <button type="button" class="sek klein vr-pm" data-aktion="vr-minus" data-id="${esc(a.id)}" aria-label="${esc(t('vorrat.entnehmen', { name: a.name }))}"${ist(a) ? '' : ' disabled'}>−</button>
    <button type="button" class="sek klein vr-pm" data-aktion="vr-plus" data-id="${esc(a.id)}" aria-label="${esc(t('vorrat.auffuellen', { name: a.name }))}">+</button></li>`;
}

const gruppen = artikel => gruppiert(artikel).map(([g, liste]) =>
  `<h2 class="menueblock">${esc(g || t('vorrat.ohneGruppe'))}</h2><ul class="karte td-liste">${liste.map(a => artikelZeile(a)).join('')}</ul>`).join('');

// Jahresfilter: die erste Bestandszeile, die im gewählten Jahr abläuft (chargen ist nach Datum sortiert)
const imJahr = c => !jahr || !!c.mhd?.startsWith(jahr);
const jahresZeile = a => chargen(a).find(c => c.mhd && imJahr(c));
// Gefilterte Artikel als eine Liste ohne Gruppen, das früheste Datum zuerst
const nachDatum = artikel => artikel.filter(jahresZeile)
  .sort((a, b) => jahresZeile(a).mhd.localeCompare(jahresZeile(b).mhd) || a.name.localeCompare(b.name, locale()));

// Knöpfe für die Jahre, in denen wirklich etwas abläuft (ein gewähltes bleibt stehen, damit man es abschalten kann)
function jahrLeiste(d) {
  const jahre = [...new Set([...d.flatMap(a => chargen(a).map(c => c.mhd?.slice(0, 4))), jahr].filter(Boolean))].sort();
  if (!jahre.length) return '';
  return `<div class="chips vr-jahre" role="group" aria-label="${esc(t('vorrat.jahrFilter'))}"><span>${esc(t('vorrat.jahrFilter'))}</span>${jahre.map(j =>
    `<button type="button" class="chip" data-aktion="vr-jahr" data-wert="${esc(j)}" aria-pressed="${j === jahr}">${esc(j)}</button>`).join('')}</div>`;
}

function baldZeile({ a, c, z }) {
  const info = [eintragText(a, c), mhdText(c.mhd), c.ort].filter(Boolean).join(' · ');
  return `<li class="vr-zeile vr-${z}"><button type="button" class="td-text" data-aktion="vr-offen" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><small>${esc(info)}</small></button>
    <button type="button" class="sek klein" data-aktion="vr-weniger" data-id="${esc(a.id)}" data-charge="${esc(c.id)}">${esc(t('vorrat.verbraucht'))}</button></li>`;
}

// Die Artikel der gerade gezeigten Ansicht in Listenreihenfolge (ohne Doppelte): das geht der Rundgang durch
function sichtbareArtikel() {
  const d = daten() ?? [];
  const art = ansicht();
  if (art === 'bald') return [...new Map(baldListe(d, heute()).filter(x => trifft(x.a) && imJahr(x.c)).map(x => [x.a.id, x.a])).values()];
  const liste = (art === 'fehlt' ? d.filter(a => fehlt(a) > 0) : d).filter(trifft);
  return jahr ? nachDatum(liste) : gruppiert(liste).flatMap(([, l]) => l);
}

// Suche oben auf der Seite: passt der Artikelname zum Suchtext (ohne Rücksicht auf Groß-/Kleinschreibung, Umlaute und Satzzeichen)?
const suchSchluessel = () => normalform(suche);
const trifft = a => { const k = suchSchluessel(); return !k || normalform(a.name).includes(k); };

function seite() {
  const d = daten();
  if (!d) return `<p class="leise mitte">${esc(t('vorrat.laedt'))}</p>`;
  if (!d.length) return `<p class="leise mitte">${esc(t('vorrat.leer'))}</p>`;
  const art = ansicht();
  const luecken = d.filter(a => fehlt(a) > 0);
  const bald = baldListe(d, heute());
  const knopf = (x, text) => `<button type="button" data-aktion="vr-ansicht" data-wert="${x}" aria-pressed="${x === art}">${esc(text)}</button>`;
  return `<input id="vrSuche" class="ek-suche" type="search" value="${esc(suche)}" placeholder="${esc(t('vorrat.suche'))}" aria-label="${esc(t('vorrat.suche'))}" autocomplete="off" enterkeyhint="search">
    <div class="segment td-filter">${knopf('alle', t('vorrat.ansicht.alle'))}${knopf('fehlt', t('vorrat.ansicht.fehlt', { n: luecken.length }))}${knopf('bald', t('vorrat.ansicht.bald', { n: bald.length }))}</div>
    <div id="vrListe">${listeHtml(d)}</div>`;
}

// Der Teil unter den Reitern: Rundgang-Knopf und Liste, gefiltert nach dem Suchtext (beim Tippen wird nur dieser Teil neu gezeichnet)
function listeHtml(d) {
  const art = ansicht();
  const luecken = d.filter(a => fehlt(a) > 0);
  const anzahl = sichtbareArtikel().length;
  let html = jahrLeiste(d);
  if (anzahl) html += `<button type="button" class="sek breit vr-rundgang" data-aktion="vr-rundgang">${esc(t('vorrat.rundgang', { n: anzahl }))}</button>`;
  const ansichtLeer = art === 'alle' ? !d.length : art === 'fehlt' ? !luecken.length : !baldListe(d, heute()).length;
  if (suchSchluessel() && !anzahl && !ansichtLeer) return html + `<p class="leise mitte">${esc(t('vorrat.nichtsGefunden', { text: suche.trim() }))}</p>`;
  if (jahr && art !== 'bald') {
    const treffer = sichtbareArtikel();
    html += treffer.length ? `<ul class="karte td-liste">${treffer.map(a => artikelZeile(a, jahresZeile(a))).join('')}</ul>` : `<p class="leise mitte">${esc(t('vorrat.nichtsImJahr', { jahr }))}</p>`;
  } else if (art === 'alle') html += gruppen(d.filter(trifft));
  else if (art === 'fehlt') html += luecken.length ? gruppen(luecken.filter(trifft)) : `<p class="leise mitte">${esc(t('vorrat.nichtsFehlt'))}</p>`;
  else {
    const treffer = baldListe(d, heute()).filter(x => trifft(x.a) && imJahr(x.c));
    html += treffer.length ? `<ul class="karte td-liste">${treffer.map(baldZeile).join('')}</ul>` : `<p class="leise mitte">${esc(jahr ? t('vorrat.nichtsImJahr', { jahr }) : t('vorrat.nichtsBald'))}</p>`;
  }
  return html;
}

// ---------- Fenster zu einem Artikel: der Bestand zuerst ----------

const packText = a => (a.packung ? groesseText(a.packung, a.packEh ?? 'g') : '');
const kopfText = a => [t('vorrat.istVonSoll', { ist: zahlText(ist(a)), soll: menge(a.soll, a.einheit) }), a.packung ? t('vorrat.packungKopf', { text: packText(a) }) : '', normalform(einkaufName(a)) !== normalform(a.name) ? t('vorrat.aufListeAls', { name: einkaufName(a) }) : '', a.notiz].filter(Boolean).join(' · ');
// Eine Bestandszeile als Text, z. B. „2 Pack à 1 kg“ (die Größe steht nur, wenn sie von der üblichen abweicht)
const eintragText = (a, c) => menge(c.menge, a.einheit) + (c.groesse && c.groesse !== a.packung ? ' ' + t('vorrat.aGroesse', { groesse: groesseText(c.groesse, a.packEh ?? 'g') }) : '');

function chargenListe(a) {
  const l = chargen(a);
  if (!l.length) return `<p class="leise">${esc(t('vorrat.nochNichts'))}</p>`;
  return `<ul class="td-liste">${l.map(c => `<li class="vr-zeile${zustand(c.mhd, heute()) ? ' vr-' + zustand(c.mhd, heute()) : ''}">
    <button type="button" class="td-text" data-aktion="vr-eintrag" data-id="${esc(a.id)}" data-charge="${esc(c.id)}"><b>${esc(eintragText(a, c))} ✎</b><small>${esc([mhdText(c.mhd), c.ort].filter(Boolean).join(' · '))}</small></button>
    <button type="button" class="sek klein vr-pm" data-aktion="vr-weniger" data-id="${esc(a.id)}" data-charge="${esc(c.id)}" aria-label="${esc(t('vorrat.einsWeniger'))}" title="${esc(t('vorrat.einsWeniger'))}">−</button>
    <button type="button" class="sek klein vr-pm" data-aktion="vr-mehr" data-id="${esc(a.id)}" data-charge="${esc(c.id)}" aria-label="${esc(t('vorrat.einsMehr'))}" title="${esc(t('vorrat.einsMehr'))}">+</button>
    <button type="button" class="mu-zurueck" data-aktion="vr-charge-weg" data-id="${esc(a.id)}" data-charge="${esc(c.id)}" aria-label="${esc(t('vorrat.entfernen'))}" title="${esc(t('vorrat.entfernen'))}">✕</button></li>`).join('')}</ul>`;
}

// Vorgabe fürs Feld: der zuletzt benutzte Ort, solange noch etwas dort liegt, sonst der Standardort
const ortVorgabe = () => orte().find(o => gleichOrt(o, localStorage.getItem(ORT_KEY) ?? '')) ?? standardOrt();

// Die Eingabefelder zum Dazulegen oder Ändern einer Zeile: Menge, Haltbar bis, (Packungsgröße), Lagerort.
// c = die Zeile, die geändert wird, sonst null; n = Vorgabe für die Menge
function dazuFelder(a, c, n) {
  const groessen = a.packung ? [...new Set([a.packung, ...chargen(a).map(x => x.groesse).filter(Boolean)])].sort((x, y) => x - y) : [];
  const gText = w => groesseText(w, a.packEh ?? 'g');
  return `<div class="vr-felder"><div><label for="vrMenge">${esc(t('vorrat.menge'))}</label><div class="vr-mengenfeld"><button type="button" class="sek klein vr-pm" data-aktion="vr-menge-minus" aria-label="${esc(t('vorrat.einsWeniger'))}">−</button><input type="text" id="vrMenge" inputmode="decimal" value="${esc(zahlText(c?.menge ?? n))}"><button type="button" class="sek klein vr-pm" data-aktion="vr-menge-plus" aria-label="${esc(t('vorrat.einsMehr'))}">+</button></div></div>
    <div><label for="vrMhd">${esc(t('vorrat.haltbarBis'))}</label><input type="text" id="vrMhd" inputmode="numeric" placeholder="${esc(t('vorrat.haltbarBeispiel'))}" value="${esc(c?.mhd ? datumKurz(c.mhd) : '')}"></div></div>
    <p class="leise vr-hinweis" id="vrMhdText"></p>
    ${a.packung ? `<label for="vrGroesse">${esc(t('vorrat.groesse'))}</label><input type="text" id="vrGroesse" maxlength="12" value="${esc(gText(c?.groesse ?? a.packung))}">
    <div class="vr-orte" id="vrGroessen">${groessen.map(g => `<button type="button" class="sek klein" data-aktion="vr-groesse" data-wert="${esc(gText(g))}">${esc(gText(g))}</button>`).join('')}</div>` : ''}
    <label for="vrOrt">${esc(t('vorrat.ort'))}</label><input type="text" id="vrOrt" maxlength="40" value="${esc(c?.ort ?? ortVorgabe())}">
    <div class="vr-orte" id="vrOrte">${ortKnoepfe()}</div>
    <p class="fehler" id="vrFehler"></p>`;
}

// Knopf mit zwei Beschriftungen: ist das Datumsfeld leer, steht es im Knopf („Ohne Datum dazulegen“), damit ein Tipp immer genügt
const dazuKnopf = (basis, ohne) => `<button type="submit" class="prim" id="vrDazuKnopf" data-t="${esc(t(basis))}" data-o="${esc(t(ohne))}">${esc(t(ohne))}</button>`;
function knopfText(datum) {
  const k = $('#vrDazuKnopf');
  if (k) k.textContent = leseDatum(datum) === null ? k.dataset.o : k.dataset.t;
}

function dazuForm() {
  $('#vrDazu').addEventListener('submit', ev => { ev.preventDefault(); speichereEintrag(); });
  zeigeDatum($('#vrMhd').value);
}

function zeigeDialog() {
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

// Das Fenster zu einem Artikel: oben der Bestand (Zeile antippen = ändern), darunter was man damit tun kann
function artikelDialog(id) {
  const a = finde(id);
  if (!a) return;
  offenId = id; rundgang = null;
  dlg.innerHTML = `<h2 tabindex="-1" autofocus>${esc(a.name)}</h2><p class="leise" id="vrKopf">${esc(kopfText(a))}</p>
    <div id="vrChargen">${chargenListe(a)}</div>
    <button type="button" class="prim breit" data-aktion="vr-dazu" data-id="${esc(a.id)}">${esc(t('vorrat.dazuNeu'))}</button>
    ${einkaufKnopf(a)}<p class="leise" id="vrInfo"></p>
    ${a.packung ? '' : `<button type="button" class="sek breit" data-aktion="vr-packung" data-id="${esc(a.id)}">${esc(t('vorrat.packungFestlegen'))}</button>`}
    <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-aendern" data-id="${esc(a.id)}">${esc(t('vorrat.stammAendern'))}</button>
    <button type="button" class="sek" data-aktion="vr-zu">${esc(t('vorrat.schliessen'))}</button></div>`;
  zeigeDialog();
}

// Formular zum Dazulegen (cid leer) oder Ändern einer Zeile, im selben Fenster. nach: was danach passiert
function eintragDialog(id, { cid = null, nach = 'zu', menge: n = 1 } = {}) {
  const a = finde(id);
  if (!a) return;
  const c = cid ? chargen(a).find(x => x.id === cid) ?? null : null;
  offenId = id; dazu = { cid: c ? cid : null, nach };
  dlg.innerHTML = `<h2 tabindex="-1" autofocus>${esc(t(c ? 'vorrat.eintragAendern' : 'vorrat.schnellTitel', { name: a.name }))}</h2><p class="leise" id="vrKopf">${esc(kopfText(a))}</p>
    <form id="vrDazu" autocomplete="off">${dazuFelder(a, c, n)}
    <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-dazu-zu">${esc(t('app.abbrechen'))}</button>
    ${c ? `<button type="submit" class="prim">${esc(t('vorrat.speichern'))}</button>` : dazuKnopf('vorrat.dazuKurz', 'vorrat.dazuOhneDatum')}</div></form>`;
  dazuForm();
  zeigeDialog();
  if (!c) $('#vrMhd').focus();
}

// Nach dem Speichern oder Abbrechen: dahin zurück, woher man kam
function zurueckZu() {
  switch (dazu.nach) {
    case 'artikel': artikelDialog(offenId); break;
    case 'rundgang-weiter': rundgangSeite(); break;
    case 'rundgang-bleib': rundgangSeite(); break;
    default: dlg.close();
  }
}

// ---------- Auf die Einkaufsliste ----------

let einkaufZurueck = null; // nimmt das zuletzt Daraufgesetzte wieder von der Liste

const einkaufKnopf = a => `<button type="button" class="sek breit" data-aktion="vr-einkauf" data-id="${esc(a.id)}">${esc(t('vorrat.einkaufKnopf'))}</button>`;

// Fragt im selben Fenster, wie viel auf die Liste soll (vorbelegt mit dem Fehlenden)
function einkaufDialog(id) {
  const a = finde(id);
  if (!a) return;
  offenId = id;
  dlg.innerHTML = `<h2 tabindex="-1" autofocus>${esc(t('vorrat.einkaufTitel', { name: a.name }))}</h2><p class="leise" id="vrKopf">${esc(kopfText(a))}</p>
    <form id="vrEinkaufForm" autocomplete="off"><label for="vrMenge">${esc(t('vorrat.einkaufWieViel'))}</label>
    <div class="vr-mengenfeld"><button type="button" class="sek klein vr-pm" data-aktion="vr-menge-minus" aria-label="${esc(t('vorrat.einsWeniger'))}">−</button><input type="text" id="vrMenge" inputmode="decimal" value="${esc(zahlText(fehlt(a) || 1))}"><button type="button" class="sek klein vr-pm" data-aktion="vr-menge-plus" aria-label="${esc(t('vorrat.einsMehr'))}">+</button><span class="vr-einheit">${esc(a.einheit ?? '')}</span></div>
    <p class="fehler" id="vrFehler"></p>
    <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-einkauf-zu">${esc(t('app.abbrechen'))}</button>
    <button type="submit" class="prim">${esc(t('vorrat.einkaufAuf'))}</button></div></form>`;
  $('#vrEinkaufForm').addEventListener('submit', ev => { ev.preventDefault(); aufListe(id); });
  zeigeDialog();
  $('#vrMenge').focus(); $('#vrMenge').select();
}

// Zurück dahin, woher man kam: zum Rundgang oder zum Artikelfenster
function nachEinkauf(id) {
  if (rundgang) rundgangSeite(); else artikelDialog(id);
}

function aufListe(id) {
  const a = finde(id);
  if (!a) return;
  const n = zahl($('#vrMenge').value);
  if (!n) { $('#vrFehler').textContent = t('vorrat.mengeFehlt'); return; }
  const text = menge(n, a.einheit);
  const name = einkaufName(a);
  const r = aufEinkaufsliste(name, text);
  einkaufZurueck = r?.zurueck ?? null;
  nachEinkauf(id);
  const info = $('#vrInfo');
  if (!info) return;
  info.innerHTML = !r ? esc(t('vorrat.einkaufNichts'))
    : r.art === 'schon' ? esc(t('vorrat.einkaufSchon', { liste: r.liste }))
      : `${esc(t('vorrat.einkaufDrauf', { liste: r.liste, text: `${text} ${name}` }))} <button type="button" class="sek klein" data-aktion="vr-einkauf-zurueck">${esc(t('vorrat.rueckgaengig'))}</button>`;
}

function aufListeZurueck() {
  einkaufZurueck?.();
  einkaufZurueck = null;
  const info = $('#vrInfo');
  if (info) info.textContent = t('vorrat.einkaufZurueck');
}

// ---------- Rundgang: Artikel für Artikel durchgehen (Erstaufnahme und Inventur) ----------

function rundgangStart() {
  const ids = sichtbareArtikel().map(a => a.id);
  if (!ids.length) return;
  rundgang = { ids, pos: 0 };
  rundgangSeite();
}

function rundgangWeiter() {
  rundgang.pos++;
  rundgangSeite();
}

function rundgangEnde() {
  const luecken = (daten() ?? []).filter(a => fehlt(a) > 0).length;
  offenId = null;
  dlg.innerHTML = `<h2 tabindex="-1" autofocus>${esc(t('vorrat.rundgangFertig'))}</h2>
    <p>${esc(t('vorrat.rundgangDurch', { n: rundgang.ids.length }))}</p>
    <p>${esc(luecken ? t('vorrat.rundgangFehlt', { n: luecken }) : t('vorrat.nichtsFehlt'))}</p>
    <div class="knoepfe"><button type="button" class="prim" data-aktion="vr-zu">${esc(t('vorrat.schliessen'))}</button></div>`;
  rundgang = null;
  zeigeDialog();
}

// Noch nichts da (Erstaufnahme): gleich die Felder, Menge = Soll. Schon etwas da (Inventur): der Bestand mit −/+, „Stimmt“ geht weiter.
function rundgangSeite() {
  const r = rundgang;
  while (r.pos < r.ids.length && !finde(r.ids[r.pos])) r.pos++; // von anderswo gelöscht
  if (r.pos >= r.ids.length) { rundgangEnde(); return; }
  const a = finde(r.ids[r.pos]);
  offenId = a.id;
  const hat = chargen(a).length > 0;
  const vor = `${t('vorrat.rundgangStelle', { n: r.pos + 1, von: r.ids.length })} · `;
  const kopf = `<div class="vr-kopfzeile"><h2 tabindex="-1" autofocus>${esc(a.name)}</h2><button type="button" class="mu-zurueck" data-aktion="vr-zu" aria-label="${esc(t('vorrat.beenden'))}" title="${esc(t('vorrat.beenden'))}">✕</button></div>
    <p class="leise" id="vrKopf" data-vor="${esc(vor)}">${esc(vor + kopfText(a))}</p>
    ${fehlt(a) ? `${einkaufKnopf(a)}<p class="leise" id="vrInfo"></p>` : ''}`;
  if (!hat) {
    dazu = { cid: null, nach: 'rundgang-weiter' };
    dlg.innerHTML = `${kopf}<form id="vrDazu" autocomplete="off">${dazuFelder(a, null, fehlt(a) || 1)}
      <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-rg-weiter">${esc(t('vorrat.ueberspringen'))}</button>
      ${dazuKnopf('vorrat.eintragenWeiter', 'vorrat.eintragenOhneDatum')}</div></form>`;
    dazuForm();
  } else {
    dlg.innerHTML = `${kopf}<div id="vrChargen">${chargenListe(a)}</div>
      <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-dazu" data-id="${esc(a.id)}">${esc(t('vorrat.dazuKurz'))}</button>
      <button type="button" class="prim" data-aktion="vr-rg-weiter">${esc(t('vorrat.stimmtWeiter'))}</button></div>`;
  }
  zeigeDialog();
  if (!hat) $('#vrMhd').focus();
}

// Nur Kopf und Bestand nachführen, damit beim Tippen nichts verloren geht (auch bei Änderungen von anderen Geräten)
function aktualisiereDialog() {
  if (!dlg.open || !offenId || !$('#vrKopf')) return;
  const a = finde(offenId);
  if (!a) return;
  $('#vrKopf').textContent = ($('#vrKopf').dataset.vor ?? '') + kopfText(a);
  if ($('#vrChargen')) $('#vrChargen').innerHTML = chargenListe(a);
  if ($('#vrOrte')) $('#vrOrte').innerHTML = ortKnoepfe();
}

// Die Eingaben aus dazuFelder lesen; bei Unverständlichem steht der Fehler im Fenster und es kommt null
function leseDazu(a) {
  const n = zahl($('#vrMenge').value);
  const mhd = leseDatum($('#vrMhd').value);
  const gl = $('#vrGroesse') ? leseGroesse($('#vrGroesse').value) : null;
  const fehler = !n ? 'vorrat.mengeFehlt' : mhd === undefined ? 'vorrat.datumFalsch' : gl === undefined ? 'vorrat.groesseFalsch' : gl && gl.eh !== a.packEh ? 'vorrat.groesseEinheit' : '';
  $('#vrFehler').textContent = fehler ? t(fehler, { packung: packText(a) }) : '';
  if (fehler) return null;
  const ort = passenderOrt($('#vrOrt').value.trim());
  localStorage.setItem(ORT_KEY, ort);
  const groesse = gl && gl.wert !== a.packung ? gl.wert : null; // nur speichern, wenn sie von der üblichen abweicht
  return { n, mhd, ort, groesse };
}

function speichereEintrag() {
  const a = finde(offenId);
  if (!a) return;
  const z = leseDazu(a);
  if (!z) return;
  const { n, mhd, ort, groesse } = z;
  const warLeer = !chargen(a).length;
  const zeile = (menge_) => ({ menge: menge_, mhd, ort, ...(groesse ? { groesse } : {}) });
  // Gleiches Datum, gleicher Ort, gleiche Größe: zusammenzählen statt eine zweite Zeile anzulegen
  const gleich = chargen(a).find(c => c.id !== dazu.cid && c.mhd === mhd && c.ort === ort && (c.groesse ?? null) === groesse);
  if (gleich) {
    ablage().setzeCharge(a.id, gleich.id, zeile(runde(n + gleich.menge)));
    if (dazu.cid) ablage().setzeCharge(a.id, dazu.cid, null); // die geänderte Zeile ging in der gleichen auf
  } else ablage().setzeCharge(a.id, dazu.cid ?? neueId(), zeile(n));
  if (dazu.nach === 'rundgang-weiter' && warLeer) rundgangWeiter(); else zurueckZu();
}

// Unter dem Feld steht sofort, wie die Eingabe verstanden wird
function zeigeDatum(text) {
  const mhd = leseDatum(text), feld = $('#vrMhdText');
  if (feld) feld.textContent = mhd === undefined ? t('vorrat.datumFalsch') : mhd ? mhdText(mhd) : '';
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
  rausVorschlag();
}

// „Rückgängig“-Hinweis unten
function hinweis(text, rueckgaengig) {
  let el = $('#vrToast');
  if (!el) { el = document.createElement('div'); el.id = 'vrToast'; el.className = 'ek-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = `<span>${esc(text)}</span><button type="button" data-aktion="vr-toast">${esc(t('vorrat.rueckgaengig'))}</button>`;
  el._rueckgaengig = rueckgaengig;
  el.hidden = false;
  clearTimeout(toastZeit);
  toastZeit = setTimeout(() => { el.hidden = true; }, 6000);
}

// „−“ in der Liste: eins aus der Zeile nehmen, die zuerst abläuft
function entnimm(id) {
  const a = finde(id);
  const e = a && eineEntnehmen(a);
  if (!e) return;
  const rest = runde(ist(a) - faktor(a, e.vorher));
  ablage().setzeCharge(id, e.id, e.charge);
  hinweis(t('vorrat.entnommen', { name: a.name, rest: zahlText(Math.max(0, rest)) }), () => ablage().setzeCharge(id, e.id, e.vorher));
}

function weniger(id, cid) {
  const c = finde(id)?.chargen?.[cid];
  if (!c) return;
  const rest = runde(c.menge - 1);
  ablage().setzeCharge(id, cid, rest > 0 ? { ...c, menge: rest } : null);
}

// ---------- Feld „Gruppe“ mit eigener Auswahlliste ----------

// Statt der Liste des Handys (datalist): aufklappen mit ▾ oder beim Antippen, Tippen filtert, neue Namen bleiben erlaubt
const klappfeld = (id, wert) => `<div class="vr-klapp"><div class="vr-klappkopf"><input type="text" id="${id}" maxlength="60" value="${esc(wert)}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="${id}Liste">
    <button type="button" class="sek vr-klappknopf" data-aktion="vr-klapp" aria-label="${esc(t('vorrat.auswahlZeigen'))}">▾</button></div>
    <ul class="vr-klappliste" id="${id}Liste" role="listbox" hidden></ul></div>`;

function klappZeigen(filtern) {
  const feld = $('#vrGruppe'), liste = $('#vrGruppeListe');
  const k = filtern ? normalform(feld.value) : '';
  const werte = verschiedene('gruppe').filter(w => !k || normalform(w).includes(k));
  liste.innerHTML = werte.map(w => `<li><button type="button" role="option" data-aktion="vr-klappwahl" data-wert="${esc(w)}" aria-selected="${w === feld.value}">${esc(w)}</button></li>`).join('');
  liste.hidden = !werte.length;
  feld.setAttribute('aria-expanded', String(!liste.hidden));
}

function klappZu() {
  const liste = $('#vrGruppeListe');
  if (!liste) return;
  liste.hidden = true;
  $('#vrGruppe').setAttribute('aria-expanded', 'false');
}

// Feld nach oben rücken, damit die Liste über den Knöpfen Platz hat. Erst nach dem Antippen: schon beim Fokus verrutschte das
// Feld unter dem Finger, und die Liste ging sofort wieder zu.
const klappRuecken = () => $('label[for="vrGruppe"]').scrollIntoView({ block: 'start' });

function klappAnschliessen() {
  const feld = $('#vrGruppe');
  feld.addEventListener('focus', () => klappZeigen(false));
  feld.addEventListener('click', () => { if ($('#vrGruppeListe').hidden) klappZeigen(false); klappRuecken(); });
  feld.addEventListener('blur', klappZu);
  $('#vrForm').addEventListener('click', ev => { if (!ev.target.closest('.vr-klapp')) klappZu(); });
}

// ---------- Artikel anlegen und ändern ----------

function formular(a, fokus = null) {
  offenId = null; stammId = a?.id ?? null;
  dlg.innerHTML = `<h2${a ? ' tabindex="-1" autofocus' : ''}>${esc(t(a ? 'vorrat.artikelAendern' : 'vorrat.neu'))}</h2><form id="vrForm" autocomplete="off">
    <label for="vrName">${esc(t('vorrat.name'))}</label><input type="text" id="vrName" maxlength="60" value="${esc(a?.name ?? '')}">
    <div class="vr-orte" id="vrNameChips"></div>
    <label for="vrVorgabe">${esc(t('vorrat.vorgabe'))}</label><input type="text" id="vrVorgabe" maxlength="60" placeholder="${esc(t('vorrat.vorgabeBeispiel'))}" value="${esc(vorgabenListe()[a?.vorgabe]?.name ?? '')}">
    <div class="vr-orte" id="vrVorgabeChips">${vorgabeChips(vorgabenListe()[a?.vorgabe]?.name ?? a?.name ?? '', 'vr-link-vorschlag')}</div>
    <label for="vrGruppe">${esc(t('vorrat.gruppe'))}</label>${klappfeld('vrGruppe', a?.gruppe ?? '')}
    <div class="vr-felder"><div><label for="vrSoll">${esc(t('vorrat.soll'))}</label><input type="text" id="vrSoll" inputmode="decimal" value="${a ? esc(zahlText(a.soll)) : ''}"></div>
    <div><label for="vrEinheit">${esc(t('vorrat.einheit'))}</label><input type="text" id="vrEinheit" list="vrEinheiten" maxlength="30" value="${esc(a?.einheit ?? '')}">${datalist('vrEinheiten', verschiedene('einheit'))}</div></div>
    <label for="vrPackung">${esc(t('vorrat.packung'))}</label><input type="text" id="vrPackung" maxlength="12" placeholder="${esc(t('vorrat.packungBeispiel'))}" value="${esc(a ? packText(a) : '')}">
    <label for="vrNotiz">${esc(t('vorrat.notiz'))}</label><input type="text" id="vrNotiz" maxlength="120" value="${esc(a?.notiz ?? '')}">
    <label class="schalter"><input type="checkbox" id="vrOhneKochen"${a?.ohneKochen ? ' checked' : ''}> <span>${esc(t('vorrat.ohneKochen'))}</span></label>
    <p class="fehler" id="vrFehler"></p>
    ${a ? `<div class="td-unten"><button type="button" class="gefahr klein" data-aktion="vr-loeschen" data-id="${esc(a.id)}">${esc(t('vorrat.loeschen'))}</button></div>` : ''}
    <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-form-zu">${esc(t('app.abbrechen'))}</button>
    <button type="submit" class="prim">${esc(t('vorrat.speichern'))}</button></div></form>`;
  $('#vrForm').addEventListener('submit', ev => { ev.preventDefault(); speichere(a?.id); });
  klappAnschliessen();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  if (fokus) { const f = $('#' + fokus); f.focus(); f.scrollIntoView({ block: 'center' }); }
}

function speichere(id) {
  const name = $('#vrName').value.trim();
  const soll = zahl($('#vrSoll').value);
  const pk = leseGroesse($('#vrPackung').value);
  const fehler = !name ? 'vorrat.nameFehlt' : soll === null ? 'vorrat.sollFehlt' : pk === undefined ? 'vorrat.groesseFalsch' : '';
  if (fehler) { $('#vrFehler').textContent = t(fehler); return; }
  const felder = {
    name, soll, gruppe: $('#vrGruppe').value.trim(), einheit: $('#vrEinheit').value.trim(), notiz: $('#vrNotiz').value.trim(), ohneKochen: $('#vrOhneKochen').checked,
    packung: pk?.wert ?? null, packEh: pk?.eh ?? null,
  };
  // Nur eine geänderte Verknüpfung speichern (leer = keine). Unberührt bleibt sie, auch wenn die Einkaufsliste noch lädt.
  const linkFeld = $('#vrVorgabe'), link = linkFeld.value.trim();
  if (linkFeld.value !== linkFeld.defaultValue) felder.vorgabe = link ? vorgabeSichern(link) ?? finde(id)?.vorgabe ?? null : null;
  if (id && finde(id)) ablage().aendere(id, felder);
  else ablage().neu([{ id: neueId(), nr: Math.max(0, ...daten().map(a => a.nr ?? 0)) + 1, ...felder, chargen: {} }]);
  if (id && finde(id)) artikelDialog(id); else dlg.close(); // geänderten Artikel: zurück zu seinem Fenster
  zeichne();
}

async function loesche(id) {
  const a = finde(id);
  if (!a || !await bestaetige(t('vorrat.loeschenTitel'), `<p>${esc(t('vorrat.loeschenFrage', { name: a.name }))}</p>`, t('vorrat.loeschen'), true)) return;
  if (dlg.open) dlg.close();
  ablage().loesche(id);
  zeichne();
}

// ---------- Rotieren: Gekauftes von der Einkaufsliste aus in den Vorrat tauschen ----------

// fertig(vorrat): Eintrag ist erledigt. vorrat = { text, zurueck() }, wenn der Bestand geändert wurde; zurueck() macht das
// rückgängig und gibt false zurück, wenn inzwischen jemand an diesen Zeilen war (dann bleibt der Vorrat, wie er ist)
export function rotierDialog(name, mengeText, fertig) {
  const treffer = vorratTreffer(name);
  if (!treffer.length) { fertig(); return; } // den Artikel gibt es nicht mehr
  rot = { ids: treffer.map(a => a.id), id: treffer[0].id, menge: mengeText, fertig, rausSelbst: false };
  rotSeite();
}

function rotSeite() {
  const a = finde(rot.id);
  if (!a) return;
  offenId = null; rundgang = null;
  const neu = anzahlAus(rot.menge, a.einheit);
  rot.rausSelbst = false;
  const wahl = rot.ids.length < 2 ? '' : `<p class="leise">${esc(t('vorrat.rotWelcher'))}</p><div class="vr-orte">${rot.ids.map(finde).filter(Boolean)
    .map(x => `<button type="button" class="${x.id === a.id ? 'prim' : 'sek'} klein" data-aktion="vr-rot-artikel" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`;
  const bestand = chargen(a).map(c => `<li>${esc([eintragText(a, c), mhdText(c.mhd), c.ort].filter(Boolean).join(' · '))}</li>`).join('');
  dlg.innerHTML = `<h2 tabindex="-1" autofocus>${esc(t('vorrat.rotTitel', { name: a.name }))}</h2>${wahl}<p class="leise">${esc(kopfText(a))}</p>
    ${bestand ? `<ul class="leise vr-rotbestand">${bestand}</ul>` : ''}
    <form id="vrRotForm" autocomplete="off">${dazuFelder(a, null, neu)}
    <label for="vrRaus">${esc(t('vorrat.rotRaus'))}</label><input type="text" id="vrRaus" inputmode="decimal" value="${esc(zahlText(altesRaus(a, neu)))}">
    <p class="leise vr-hinweis">${esc(t('vorrat.rotRausHinweis'))}</p>
    <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-zu">${esc(t('app.abbrechen'))}</button>
    <button type="button" class="sek" data-aktion="vr-rot-nur">${esc(t('vorrat.rotNur'))}</button>
    <button type="submit" class="prim">${esc(t('vorrat.rotFertig'))}</button></div></form>`;
  $('#vrRotForm').addEventListener('submit', ev => { ev.preventDefault(); rotSpeichern(); });
  zeigeDialog();
}

// „Altes herausnehmen“ folgt der neuen Menge, solange man es nicht selbst geändert hat
function rausVorschlag() {
  const f = $('#vrRaus'), a = rot && finde(rot.id);
  if (!f || !a || rot.rausSelbst) return;
  const gl = $('#vrGroesse') ? leseGroesse($('#vrGroesse').value) : null;
  f.value = zahlText(altesRaus(a, zahl($('#vrMenge').value) ?? 0, gl && a.packung ? gl.wert / a.packung : 1));
}

function rotSpeichern() {
  const a = finde(rot.id);
  if (!a) return;
  const z = leseDazu(a);
  if (!z) return;
  const raus = zahl($('#vrRaus').value);
  if (raus === null) { $('#vrFehler').textContent = t('vorrat.mengeFehlt'); return; }
  const weg = Math.min(raus, chargen(a).reduce((s, c) => s + c.menge, 0));
  const neu = rotiere(a, weg, { menge: z.n, mhd: z.mhd, ort: z.ort, ...(z.groesse ? { groesse: z.groesse } : {}) }, neueId());
  const vorher = Object.keys(neu).map(cid => [cid, a.chargen?.[cid] ?? null]);
  const { fertig } = rot, id = a.id;
  for (const [cid, c] of Object.entries(neu)) ablage().setzeCharge(id, cid, c);
  dlg.close();
  fertig({
    text: t('vorrat.rotErledigt', { name: a.name, neu: zahlText(z.n), raus: zahlText(weg) }),
    zurueck() {
      const jetzt = finde(id);
      if (!jetzt || !Object.entries(neu).every(([cid, c]) => stabil(jetzt.chargen?.[cid] ?? null) === stabil(c ?? null))) return false;
      for (const [cid, c] of vorher) ablage().setzeCharge(id, cid, c);
      return true;
    },
  });
}

// ---------- Menü: Lagerorte umbenennen, Soll-Liste importieren ----------

// Wie viele Zeilen liegen an jedem Ort?
const ortZaehler = () => {
  const z = new Map();
  for (const a of daten() ?? []) for (const c of chargen(a)) if (c.ort) z.set(c.ort, (z.get(c.ort) ?? 0) + 1);
  return [...z].sort((x, y) => x[0].localeCompare(y[0], locale()));
};

const orteKarte = () => {
  const l = ortZaehler();
  if (!l.length) return '';
  return `<section class="karte"><h2>${esc(t('vorrat.orteTitel'))}</h2><p class="leise">${esc(t('vorrat.orteHinweis'))}</p>
  <ul class="td-liste">${l.map(([o, n]) => `<li class="vr-zeile"><span class="td-text"><b>${esc(o)}</b><small>${esc(t('vorrat.orteZeilen', { n }))}</small></span>
    <button type="button" class="sek klein" data-aktion="vr-ort-aendern" data-wert="${esc(o)}">${esc(t('vorrat.umbenennen'))}</button></li>`).join('')}</ul></section>`;
};

function ortDialog(alt) {
  offenId = null;
  dlg.innerHTML = `<h2 tabindex="-1" autofocus>${esc(t('vorrat.ortUmbenennenTitel', { ort: alt }))}</h2><form id="vrOrtForm" autocomplete="off">
    <p class="leise">${esc(t('vorrat.ortUmbenennenHinweis'))}</p>
    <label for="vrOrtNeu">${esc(t('vorrat.ortNeu'))}</label><input type="text" id="vrOrtNeu" maxlength="40" value="${esc(alt)}">
    <p class="fehler" id="vrFehler"></p>
    <div class="knoepfe"><button type="button" class="sek" data-aktion="vr-zu">${esc(t('app.abbrechen'))}</button>
    <button type="submit" class="prim">${esc(t('vorrat.umbenennen'))}</button></div></form>`;
  $('#vrOrtForm').addEventListener('submit', ev => { ev.preventDefault(); benenneOrtUm(alt); });
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function benenneOrtUm(alt) {
  let neu = $('#vrOrtNeu').value.trim();
  if (!neu) { $('#vrFehler').textContent = t('vorrat.ortLeer'); return; }
  if (neu === alt) { dlg.close(); return; }
  if (!gleichOrt(neu, alt)) neu = passenderOrt(neu); // „keller“ → „Keller“, wenn es den Ort schon gibt
  for (const a of daten() ?? []) {
    for (const [cid, charge] of Object.entries(ortUmbenennen(a, alt, neu))) ablage().setzeCharge(a.id, cid, charge);
  }
  if (gleichOrt(localStorage.getItem(ORT_KEY) ?? '', alt)) localStorage.setItem(ORT_KEY, neu);
  dlg.close();
  zeichne();
}

// ---------- Testmodus ----------

const kontoKennung = () => speicher.benutzer()?.email?.toLowerCase() ?? 'lokal';
const testGeaendert = () => neuMalen();

export const vorrat = {
  id: 'vorrat',
  zeichne: seite,
  block: 'vorrat.block',
  einstellungen: orteKarte,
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
    'vr-jahr': data => { jahr = jahr === data.wert ? '' : data.wert; const e = $('#vrListe'), d = daten(); if (e && d) e.innerHTML = listeHtml(d); },
    'vr-ansicht': data => { localStorage.setItem(ANSICHT_KEY, data.wert); zeichne(); },
    'vr-offen': data => artikelDialog(data.id),
    'vr-minus': data => entnimm(data.id),
    'vr-einkauf': data => einkaufDialog(data.id),
    'vr-einkauf-zu': () => nachEinkauf(offenId),
    'vr-einkauf-zurueck': aufListeZurueck,
    'vr-plus': data => { rundgang = null; eintragDialog(data.id, { nach: 'zu' }); },
    'vr-dazu': data => eintragDialog(data.id, { nach: rundgang ? 'rundgang-bleib' : 'artikel', menge: fehlt(finde(data.id) ?? {}) || 1 }),
    'vr-dazu-zu': zurueckZu,
    'vr-eintrag': data => eintragDialog(data.id, { cid: data.charge, nach: rundgang ? 'rundgang-bleib' : 'artikel' }),
    'vr-groesse': data => { $('#vrGroesse').value = data.wert; rausVorschlag(); },
    'vr-form-zu': () => (stammId && finde(stammId) ? artikelDialog(stammId) : dlg.close()),
    'vr-toast': () => { const el = $('#vrToast'); el.hidden = true; el._rueckgaengig?.(); },
    'vr-name-vorschlag': data => { $('#vrName').value = data.wert; $('#vrNameChips').innerHTML = ''; $('#vrVorgabeChips').innerHTML = vorgabeChips($('#vrVorgabe').value || data.wert, 'vr-link-vorschlag'); },
    'vr-link-vorschlag': data => { $('#vrVorgabe').value = data.wert; $('#vrVorgabeChips').innerHTML = ''; },
    'vr-rot-artikel': data => { rot.id = data.id; rotSeite(); },
    'vr-rot-nur': () => { const { fertig } = rot; dlg.close(); fertig(); },
    'vr-klapp': () => { if ($('#vrGruppeListe').hidden) { klappZeigen(false); klappRuecken(); } else klappZu(); },
    'vr-klappwahl': data => { $('#vrGruppe').value = data.wert; klappZu(); $('#vrGruppe').blur(); },
    'vr-rundgang': rundgangStart,
    'vr-rg-weiter': rundgangWeiter,
    'vr-weniger': data => weniger(data.id, data.charge),
    'vr-mehr': data => mehr(data.id, data.charge),
    'vr-ort': data => { $('#vrOrt').value = data.wert; },
    'vr-ort-aendern': data => ortDialog(data.wert),
    'vr-menge-minus': () => mengeAendern(-1),
    'vr-menge-plus': () => mengeAendern(1),
    'vr-charge-weg': data => ablage().setzeCharge(data.id, data.charge, null),
    'vr-packung': data => { const a = finde(data.id); if (a) formular(a, 'vrPackung'); },
    'vr-aendern': data => { const a = finde(data.id); if (a) formular(a); },
    'vr-loeschen': data => loesche(data.id),
    'vr-zu': () => { rundgang = null; dlg.close(); },
  },
  eingabe(el) {
    if (el.id === 'vrSuche') { suche = el.value; const e = $('#vrListe'), d = daten(); if (e && d) e.innerHTML = listeHtml(d); return; }
    if (el.id === 'vrMhd') { $('#vrFehler').textContent = ''; zeigeDatum(el.value); knopfText(el.value); }
    if (el.id === 'vrGruppe') klappZeigen(true);
    if (el.id === 'vrName') $('#vrNameChips').innerHTML = vorgabeChips(el.value, 'vr-name-vorschlag');
    if (el.id === 'vrVorgabe') $('#vrVorgabeChips').innerHTML = vorgabeChips(el.value || $('#vrName').value, 'vr-link-vorschlag');
    if (el.id === 'vrRaus' && rot) rot.rausSelbst = true;
    if (el.id === 'vrMenge' || el.id === 'vrGroesse') rausVorschlag(); },
  async aenderung(el) {
    // Beim Verlassen des Datumsfelds: „12-27“ oder „2027“ wird zu „12-2027“ umgeschrieben
    if (el.id === 'vrMhd') { const mhd = leseDatum(el.value); if (mhd) { el.value = datumKurz(mhd); zeigeDatum(el.value); } return; }
  },
};
