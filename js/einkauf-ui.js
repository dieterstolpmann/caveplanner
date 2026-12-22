// Oberfläche der Einkaufsseite: Listen als Reiter, Gruppen (beliebig verschachtelt), Eingabe mit Vorschlägen und
// Mengen-Erkennung, Rundgang durch den Laden, Abhaken mit Rückgängig, Archiv. Die Logik steckt in einkauf.js, die Ablage
// in speicher.einkauf (gemeinsame Datenbank oder nur dieses Gerät, siehe einkauf-cloud.js / speicher-lokal.js).
import { t, locale, alleFassungen, sprache } from './i18n.js';
import * as E from './einkauf.js';
import { startZustand, startCloud } from './einkauf-start.js';
import { speicher } from './speicher.js';
import { testStarten, testFortsetzen, testGemerkt, testBeenden } from './einkauf-test.js';
import { abtWahlOeffnen } from './einkauf-abtwahl.js';
import { vorratHinweis, vorratTreffer, rotierDialog, vorratUmbenennen } from './vorrat-ui.js';
import { ABTGRIFF } from './icons.js';

E.setzeErkennung(sprache()); // Mengen und Abteilungen nach der Sprache der App erkennen (Sprachwechsel lädt neu)

const ALT_KEY = 'cave.einkauf.v1'; // Mockup-Daten dieses Geräts (vor der Datenbank-Anbindung)
const ALT_ERLEDIGT = 'cave.einkauf.uebernommen';
const $ = (sel, wurzel = document) => wurzel.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Speicher ----------

const echt = speicher.einkauf; // die richtige Ablage
let S = echt; // im Testmodus: die Kopie nur auf diesem Gerät (einkauf-test.js)
let Z = S.daten(); // in der gemeinsamen Datenbank anfangs null (Daten kommen gleich)
const speichere = () => S.speichere(Z); // schreibt nur, was sich geändert hat, und wartet nicht auf die Antwort

export const einkaufTest = () => S !== echt;
let H = null; // Helfer aus app.js: { neuZeichnen, bestaetige, meldung }
const HAKEN_SEKUNDEN = 5; // so lange bleibt ein abgehakter Eintrag mit grünem Haken stehen
const ROT_SEKUNDEN = 10; // so lange bleibt ein als rotiert erledigter Eintrag durchgestrichen im Abschnitt „In den Vorrat rotieren“
const ui = { rotiert: [], nachklang: new Map(), text: '', suche: '', notiz: new Map(),block: null, frage: null, zu: new Set(), zeigeZuletzt: false, toastTimer: 0, kopfSig: '', erst: false, frisch: null, frischTimer: 0, keinKlick: false };

// Wie man Neues einträgt (Menü → Einkaufen, je Gerät): „＋ Neuer Eintrag“ oben und/oder unten in jeder Gruppe/Abteilung,
// und/oder ein Eingabefeld ganz oben (mit Vorschlägen und Gruppen-Chips). Mehreres geht, gar nichts nicht.
// ?eingabe=an schaltet das Feld zusätzlich ein (die Browser-Tests nutzen das).
const NEU_KEY = 'cave.ek.neu';
const NEU_WO = ['oben', 'unten', 'feld'];
function neuWo() {
  let w = null;
  try { w = JSON.parse(localStorage.getItem(NEU_KEY)); } catch { /* unlesbar: Standard */ }
  w = Array.isArray(w) ? NEU_WO.filter(x => w.includes(x)) : [];
  return w.length ? w : ['oben'];
}
const FELD_PER_ADRESSE = new URLSearchParams(location.search).get('eingabe') === 'an';
const eingabeOben = () => FELD_PER_ADRESSE || neuWo().includes('feld');
const ROT_KEY = 'cave.ek.rotAuf'; // „In den Vorrat rotieren“ aufgeklappt? (sonst nur die Kopfzeile)

const aktuelleListe = () => {
  if (!Z) return null;
  const l = E.findeListe(Z, Z.aktiv);
  return l && !l.archiviert && E.sichtbarFuer(Z, l) ? l : E.aktiveListen(Z)[0] ?? null;
};
// Name einer Abteilung: eigener Name aus der Abteilungsliste, sonst der Standardname; unbekannte (gelöschte) zählen als „Sonstiges“
const abtStandardName = id => E.ALLE_ABT.includes(id) ? t('einkauf.abt.' + id) : t('einkauf.abt.sonstiges');
// Ein gespeicherter Standardname (gleich in welcher Sprache) zählt nicht als eigener: angezeigt wird die Sprache des Geräts.
const abtName = id => {
  const eigen = Z && E.abteilungenListe(Z).find(a => a.id === id)?.name;
  return eigen && !(E.ALLE_ABT.includes(id) && alleFassungen('einkauf.abt.' + id).includes(eigen)) ? eigen : abtStandardName(id);
};
const einfach = l => l?.schema === 'einfach';
const ansichtVon = l => einfach(l) ? 'block' : l.ansicht ?? 'rundgang';
const abisz = l => ['az', 'za'].includes(ansichtVon(l)); // alle Einträge alphabetisch, ohne Gruppen und Abteilungen

// ---------- Zeichnen ----------

// Reiter oben: eine Liste je Reiter, Farbe als Unterstrich
export function einkaufTabs() {
  if (!Z) return '';
  const akt = aktuelleListe();
  return E.aktiveListen(Z).map(l =>
    `<button type="button" role="tab" data-ek="liste" data-id="${esc(l.id)}" aria-selected="${l === akt}" style="--lf:${esc(l.farbe)}"><span><i class="ek-punkt"></i>${esc(l.name)}</span>${l.privat ? `<small>${esc(t('einkauf.privatKurz'))}</small>` : ''}</button>`).join('')
    + `<button type="button" role="tab" data-ek="neueListe" aria-label="${esc(t('einkauf.neueListe'))}" aria-selected="false">＋</button>`;
}

// Suchtext: mit dem Eingabefeld oben (?eingabe=an) filtert dessen Text, sonst das kleine Suchfeld über der Liste.
// Durchsucht werden nur die Einträge, die wirklich auf der Liste stehen, nicht die Vorgaben.
const suchtext = () => (eingabeOben() ? ui.text : ui.suche).trim();
const filterSchluessel = () => (suchtext() ? E.normalform(eingabeOben() ? E.parseMenge(ui.text).name : ui.suche) : '');

// Notiz-Filter: je Notiz „ausblenden“ (ohne) oder „nur diese“ (nur). Gilt in allen Ansichten, bis die Liste gewechselt oder die App
// neu gestartet wird. Es zählen die Notiz des Eintrags und die seiner Gruppen; „Bio, später“ sind zwei Notizen.
const teile = notiz => String(notiz ?? '').split(/\s*(?:;|,\s)\s*/).map(n => n.trim()).filter(Boolean);
const notizTeile = (e, liste) => [e.notiz, ...E.gruppenNotizen(liste, e.block)].flatMap(teile);
const notizSchluessel = n => n.toLocaleLowerCase('de').replace(/\s+/g, ' ');
const notizModus = () => new Set([...ui.notiz.values()].map(f => f.modus));
function passtNotiz(e, liste) {
  if (!ui.notiz.size) return true;
  const modi = notizTeile(e, liste).map(n => ui.notiz.get(notizSchluessel(n))?.modus);
  return !modi.includes('ohne') && (!notizModus().has('nur') || modi.includes('nur'));
}
const passt = (e, liste) => { const k = filterSchluessel(); return (!k || E.normalform(e.name).includes(k)) && passtNotiz(e, liste); };

function zeile(e, liste, mitPfad) {
  const pfad = e.block ? E.blockPfad(liste, e.block).join(' › ') : '';
  const abtOffen = !einfach(liste) && !E.abtDesEintrags(Z, e);
  const gehakt = E.halten.has(e.id); // gerade abgehakt: grüner Haken, noch ein paar Sekunden sichtbar, ein weiterer Klick nimmt den Haken zurück
  // Zwei Griffe: in Gruppen frei verschieben (⋮⋮), im Rundgang nur „in andere Abteilung“ (Ordner mit Pfeilen, Antippen öffnet die Liste)
  const griff = ansichtVon(liste) === 'rundgang'
    ? `<span class="ek-griff ek-griffabt" data-griff="${esc(e.id)}" data-ek="griffAbt" data-id="${esc(e.id)}" role="button" aria-label="${esc(t('einkauf.griffAbt', { name: e.name }))}">${ABTGRIFF}</span>`
    : `<span class="ek-griff" data-griff="${esc(e.id)}" role="img" aria-label="${esc(t('einkauf.griff', { name: e.name }))}">⋮⋮</span>`;
  // Im Rundgang gibt es keine Gruppen-Überschriften: die Notizen der Gruppen stehen deshalb bei jedem Produkt darunter
  const az = abisz(liste); // A-Z: ohne Griff; Abteilung und Gruppe stehen rechts untereinander
  const gNotizen = mitPfad || az ? E.gruppenNotizen(liste, e.block) : [];
  const azOrt = az ? [abtOffen ? '' : abtName(E.abtDesEintrags(Z, e)), pfad].map((x, i) => (x ? `<span class="${i ? 'ek-azgruppe' : 'ek-azabt'}">${esc(x)}</span>` : '')).join('') : '';
  return `<li class="ek-zeile${e.id === ui.frisch ? ' ek-frisch' : ''}${gehakt ? ' ek-gehakt' : ''}" data-eid="${esc(e.id)}">
    <button type="button" class="ek-haken" data-ek="haken" data-id="${esc(e.id)}" aria-label="${esc(t(gehakt ? 'einkauf.abhakenWeg' : 'einkauf.abhaken', { name: e.name }))}"${gehakt ? ' aria-pressed="true"' : ''}></button>
    <button type="button" class="ek-text${gNotizen.length ? ' ek-mitgn' : ''}" data-ek="${gehakt ? 'haken' : 'bearbeiten'}" data-id="${esc(e.id)}"><span class="ek-name">${esc(e.name)}</span>${e.menge ? `<span class="ek-menge">${esc(e.menge)}</span>` : ''}${e.pruefen ? `<span class="ek-pruefmarke">${esc(t('einkauf.pruefenMarke'))}</span>` : ''}${e.notiz ? `<span class="ek-notiz">${esc(e.notiz)}</span>` : ''}${gNotizen.map(n => `<span class="ek-gnotiz">${esc(n)}</span>`).join('')}</button>
    ${mitPfad && pfad ? `<span class="ek-pfad">${esc(pfad)}</span>` : ''}${!mitPfad && !az && !abtOffen && !einfach(liste) ? `<span class="ek-pfad">${esc(abtName(E.abtDesEintrags(Z, e)))}</span>` : ''}
    ${azOrt ? `<span class="ek-azort">${azOrt}</span>` : ''}
    ${abtOffen ? `<button type="button" class="ek-abtfrage" data-ek="abt" data-id="${esc(e.id)}">${esc(t('einkauf.abtFrage'))}</button>` : ''}
    ${gehakt || az ? '' : griff}</li>`;
}

// Die Zeilen einer Abteilung oder Gruppe mit „＋ Neuer Eintrag …“ davor und/oder danach (ohne Zeilen nur einmal)
function mitNeu(zeilen, ort, block, abt) {
  const w = neuWo(), oben = w.includes('oben'), unten = w.includes('unten') && !(oben && !zeilen);
  return (oben ? neuZeile(ort, block, abt, 'oben') : '') + zeilen + (unten ? neuZeile(ort, block, abt, 'unten') : '');
}

// „＋ Neuer Eintrag …“: öffnet einen kleinen Dialog mit Vorschlägen aus der Vorgabenliste
function neuZeile(ort, block, abt, wo) {
  if (filterSchluessel() || notizModus().has('nur')) return ''; // bei „nur …“ wäre ein neuer Eintrag sofort wieder unsichtbar
  return `<li class="ek-neu"><button type="button" class="ek-neubtn" data-ek="neuDialog" data-wo="${wo}" data-block="${esc(block ?? '')}" data-abt="${esc(abt ?? '')}" data-ort="${esc(ort ?? '')}" aria-label="${esc(ort ? t('einkauf.neuZeileIn', { name: ort }) : t('einkauf.neuZeile'))}">＋ ${esc(t('einkauf.neuZeile'))}</button></li>`;
}

function rundgangHtml(liste) {
  const gruppen = E.rundgang(Z, liste).map(g => ({ ...g, eintraege: g.eintraege.filter(e => passt(e, liste)) })).filter(g => g.eintraege.length);
  if (!gruppen.length) return '';
  return `<section class="karte ek-alle">${gruppen.map(g => `<div class="ek-abt" data-abt="${esc(g.abt)}"><h3>${esc(abtName(g.abt))} <span class="leise">(${g.eintraege.length})</span></h3>
    <ul class="ek-zeilen">${mitNeu(g.eintraege.map(e => zeile(e, liste, true)).join(''), abtName(g.abt), null, g.abt)}</ul></div>`).join('')}</section>`;
}

// Alle Einträge alphabetisch in einer Liste, „za“ rückwärts
function azHtml(liste) {
  const eintr = E.offene(liste).filter(e => passt(e, liste)).sort((a, b) => a.name.localeCompare(b.name, locale(), { sensitivity: 'base', numeric: true }));
  if (!eintr.length) return '';
  if (ansichtVon(liste) === 'za') eintr.reverse();
  return `<section class="karte ek-az"><ul class="ek-zeilen">${mitNeu(eintr.map(e => zeile(e, liste, false)).join(''), '', null, null)}</ul></section>`;
}

// Die Knöpfe zum Notiz-Filter: nur Notizen, die mehr als einmal auf der Liste stehen (eine Gruppennotiz zählt einmal, nicht je
// Eintrag der Gruppe); ein eingeschalteter Filter bleibt stehen. Antippen: alles → „ohne …“ → „nur …“ → alles.
function notizLeisteHtml(liste) {
  const offen = E.offene(liste);
  const gruppen = new Set();
  for (const e of offen) for (let b = liste.bloecke.find(x => x.id === e.block); b; b = liste.bloecke.find(x => x.id === b.eltern)) gruppen.add(b);
  const anzahl = new Map(), namen = new Map([...ui.notiz].map(([k, f]) => [k, f.name]));
  for (const n of [...offen, ...gruppen].flatMap(x => teile(x.notiz))) {
    const k = notizSchluessel(n);
    anzahl.set(k, (anzahl.get(k) ?? 0) + 1);
    if (anzahl.get(k) > 1 && !namen.has(k)) namen.set(k, n);
  }
  if (!namen.size) return '';
  const weg = ui.notiz.size ? offen.filter(e => !passtNotiz(e, liste)).length : 0;
  const knopf = ([k, name]) => {
    const modus = ui.notiz.get(k)?.modus ?? '';
    return `<button type="button" class="chip${modus ? ' ek-nf-' + modus : ''}" data-ek="notizFilter" data-wert="${esc(k)}" data-name="${esc(name)}" aria-pressed="${!!modus}">${esc(modus ? t('einkauf.notizFilter.' + modus, { name }) : name)}</button>`;
  };
  return `<div class="chips ek-notizfilter" role="group" aria-label="${esc(t('einkauf.notizFilter'))}">${[...namen].sort((a, b) => a[1].localeCompare(b[1], locale())).map(knopf).join('')}${weg ? `<span class="ek-nfweg">${esc(t('einkauf.notizFilter.weg', { n: weg }))}</span>` : ''}</div>`;
}

function zaehle(knoten, liste) { return knoten.eintraege.filter(e => passt(e, liste)).length + knoten.kinder.reduce((a, k) => a + zaehle(k, liste), 0); }
const alleZahl = knoten => knoten.eintraege.length + knoten.kinder.reduce((a, k) => a + alleZahl(k), 0);

function blockHtml(knoten, liste, tiefe) {
  const filter = !!filterSchluessel(), nur = notizModus().has('nur');
  const eintr = knoten.eintraege.filter(e => passt(e, liste));
  const kinder = knoten.kinder.map(k => blockHtml(k, liste, tiefe + 1)).join('');
  if (!knoten.block) {
    const kopfLos = eintr.length || (!filter && !nur);
    const inhalt = kopfLos ? mitNeu(eintr.map(e => zeile(e, liste, false)).join(''), t('einkauf.ohneGruppe'), null, null) : '';
    return (inhalt ? `<section class="karte ek-ohne"><ul class="ek-zeilen">${inhalt}</ul></section>` : '') + kinder;
  }
  // Beim Suchen und bei „nur …“ fallen leere Gruppen weg, bei „ohne …“ nur die, die der Filter geleert hat
  if ((filter || nur || (ui.notiz.size && alleZahl(knoten))) && !zaehle(knoten, liste)) return '';
  const zu = !filter && ui.zu.has(knoten.block.id);
  const eltern = knoten.block.eltern ?? null; // Griff zum Verschieben nur, wenn es etwas zu tauschen gibt
  const griff = !filter && liste.bloecke.filter(b => !b.archiviert && (b.eltern ?? null) === eltern).length > 1;
  return `<section class="karte ek-block" style="--tiefe:${tiefe}" data-block="${esc(knoten.block.id)}">
    <div class="ek-blockkopf"><button type="button" class="ek-falt" data-ek="falten" data-id="${esc(knoten.block.id)}" aria-expanded="${!zu}">${zu ? '▸' : '▾'} <b>${esc(knoten.block.name)}</b> <span class="leise">(${zaehle(knoten, liste)})</span></button>
    <button type="button" class="sek klein" data-ek="blockMenue" data-id="${esc(knoten.block.id)}" aria-label="${esc(t('einkauf.gruppeVerwalten'))}">⋯</button>
    ${griff ? `<span class="ek-bgriff" data-bgriff="${esc(knoten.block.id)}" role="img" aria-label="${esc(t('einkauf.griffGruppe', { name: knoten.block.name }))}">⋮⋮</span>` : ''}</div>
    ${knoten.block.notiz ? `<p class="ek-gruppennotiz">${esc(knoten.block.notiz)}</p>` : ''}
    ${zu ? '' :`<ul class="ek-zeilen">${mitNeu(eintr.map(e => zeile(e, liste, false)).join(''), E.blockPfad(liste, knoten.block.id).join(' › '), knoten.block.id, null)}</ul>${kinder}`}</section>`;
}

// Kasten über der Liste: Kühlbox-Hinweis bei Tiefkühlware und die Artikel, bei denen erst zu Hause nachzusehen ist
function vorherHtml(liste) {
  const kalt = E.tiefkuehlArtikel(Z, liste), pruefen = E.zuPruefen(liste);
  if (!kalt.length && !pruefen.length) return '';
  const pruefZeile = e => {
    const pfad = e.block ? E.blockPfad(liste, e.block).join(' › ') : '';
    return `<li><span class="ek-ptext"><b>${esc(e.name)}</b>${e.menge ? ` <span class="ek-menge">${esc(e.menge)}</span>` : ''}${pfad ? `<small class="leise">${esc(pfad)}</small>` : ''}</span>
      <span class="ek-pknoepfe"><button type="button" class="sek klein" data-ek="pruefenNoetig" data-id="${esc(e.id)}">${esc(t('einkauf.brauchenWir'))}</button>
      <button type="button" class="sek klein" data-ek="pruefenGenug" data-id="${esc(e.id)}" aria-label="${esc(t('einkauf.habenGenug'))}" title="${esc(t('einkauf.habenGenug'))}">✕</button></span></li>`;
  };
  return `<div class="ek-vorher">
    ${kalt.length ? `<p class="ek-kuehlbox"><b>❄️ ${esc(t('einkauf.kuehlbox'))}</b><span>${esc(t('einkauf.kuehlboxWas', { namen: kalt.map(e => e.name).join(', ') }))}</span></p>` : ''}
    ${pruefen.length ? `<section class="karte ek-pruefen"><h3>${esc(t('einkauf.vorher'))}</h3><p class="ek-pkopf">${esc(t('einkauf.pruefenKopf'))}</p><ul class="ek-pliste">${pruefen.map(pruefZeile).join('')}</ul></section>` : ''}</div>`;
}

// Gekauft, gehört in den Vorrat: ganz oben, zugeklappt nur eine Zeile. Was man in dieser Sitzung als rotiert abgehakt hat,
// steht aufgeklappt noch darunter (durchgestrichen) und lässt sich zurückholen.
function rotierHtml(liste) {
  const l = E.zumRotieren(liste);
  const fertig = ui.rotiert.filter(r => r.listeId === liste.id && liste.eintraege.some(e => e.id === r.id && e.erledigt && !e.rotieren));
  if (!l.length && !fertig.length) return '';
  const auf = localStorage.getItem(ROT_KEY) === '1';
  const text = (name, menge, durch) => `<span class="ek-text"><span class="ek-name${durch ? ' ek-durch' : ''}">${esc(name)}</span>${menge ? `<span class="ek-menge">${esc(menge)}</span>` : ''}</span>`;
  const offen = l.map(e => `<li class="ek-zeile">${text(e.name, e.menge)}
      <button type="button" class="sek klein" data-ek="rotZurueck" data-id="${esc(e.id)}" aria-label="${esc(t('einkauf.rotZurueck', { name: e.name }))}">↺ ${esc(t('einkauf.rotAufListe'))}</button>
      <button type="button" class="prim klein" data-ek="rotiert" data-id="${esc(e.id)}">${esc(t('einkauf.rotiert'))}</button></li>`);
  const erledigt = fertig.map(r => `<li class="ek-zeile ek-rotfertig">${text(r.name, r.menge, true)}
      <button type="button" class="sek klein" data-ek="rotHolen" data-id="${esc(r.id)}">↺ ${esc(t('einkauf.rueckgaengig'))}</button></li>`);
  return `<section class="karte ek-rotieren"><button type="button" class="ek-falt" data-ek="rotFalten" aria-expanded="${auf}">${auf ? '▾' : '▸'} 📦 <b>${esc(t('einkauf.rotTitel'))}</b> <span class="leise">(${l.length})</span></button>
    ${auf ? `<ul class="ek-zeilen">${[...offen, ...erledigt].join('')}</ul>` : ''}</section>`;
}

const findeEintrag = (listeId, id) => E.findeListe(Z, listeId)?.eintraege.find(x => x.id === id);

// Die Kennzeichnung „noch zu rotieren“ setzen oder wegnehmen; über die Kennungen, weil die Listen inzwischen neu geladen sein können
function setzeRotieren(listeId, id, an) {
  const e = findeEintrag(listeId, id);
  if (!e) return;
  if (an) e.rotieren = true; else delete e.rotieren;
  speichere(); neuListe();
}

// Als rotiert abhaken und das Zurückholen merken. vorrat = { text, zurueck() } aus dem Vorrat, fehlt bei „Nur abhaken“.
function rotErledigt(listeId, id, vorrat) {
  const e = findeEintrag(listeId, id);
  if (!e) return;
  const merker = {
    listeId, id, name: e.name, menge: e.menge,
    zurueck() {
      if (!ui.rotiert.includes(merker)) return; // schon zurückgeholt oder schon verschwunden
      clearTimeout(merker.timer);
      ui.rotiert = ui.rotiert.filter(r => r !== merker);
      const vorratPasst = vorrat?.zurueck() ?? true;
      setzeRotieren(listeId, id, true);
      if (!vorratPasst) toast(t('einkauf.rotVorratGeaendert'));
    },
  };
  ui.rotiert.push(merker);
  // Die durchgestrichene Zeile verschwindet nach ein paar Sekunden von selbst (wie beim grünen Haken in der Liste)
  merker.timer = setTimeout(() => { ui.rotiert = ui.rotiert.filter(r => r !== merker); neuListe(); }, ROT_SEKUNDEN * 1000);
  setzeRotieren(listeId, id, false);
  toast(vorrat?.text ?? t('einkauf.rotAbgehakt', { name: merker.name }), t('einkauf.rueckgaengig'), () => merker.zurueck());
}

// Für den Vorrat: die gemeinsame Vorgabenliste lesen und eine Vorgabe anlegen, falls es sie noch nicht gibt
export const vorgabenListe = () => Z?.katalog ?? {};
export function vorgabeSichern(name) {
  if (!Z) return undefined;
  const k = E.katalogSchluessel(Z.katalog, name);
  if (!k) return undefined;
  if (!Z.katalog[k]) {
    const v = E.abteilungVorschlag(name);
    E.neueVorgabe(Z, name, E.abtIds(Z).includes(v) ? v : null, '');
    speichere();
  }
  return k;
}

function listeHtml() {
  const liste = aktuelleListe();
  if (!liste) return `<section class="karte"><p>${esc(t('einkauf.keineListe'))}</p></section>`;
  let h;
  if (ansichtVon(liste) === 'rundgang') h = rundgangHtml(liste);
  else if (abisz(liste)) h = azHtml(liste);
  else { const w = E.nachBlock(liste); h = blockHtml(w, liste, 0); }
  if (!h) h = `<section class="karte"><p class="leise">${esc(filterSchluessel() ? t('einkauf.nichtsGefunden', { text: suchtext() }) : ui.notiz.size && E.offene(liste).length ? t('einkauf.notizFilter.leer') : t('einkauf.leer'))}</p>${filterSchluessel() ? '' : `<ul class="ek-zeilen">${mitNeu('', '', null, null)}</ul>`}</section>`;
  if (!eingabeOben() && ansichtVon(liste) === 'block') h += `<p class="ek-gruppeneu"><button type="button" class="sek klein" data-ek="neueGruppe">＋ ${esc(t('einkauf.neueGruppe'))}</button></p>`;
  const zuletzt = E.zuletztAbgehakt(liste);
  if (zuletzt.length && !filterSchluessel()) {
    h += `<section class="karte ek-zuletzt"><button type="button" class="ek-falt" data-ek="zuletzt" aria-expanded="${ui.zeigeZuletzt}">${ui.zeigeZuletzt ? '▾' : '▸'} <b>${esc(t('einkauf.zuletzt'))}</b> <span class="leise">(${zuletzt.length})</span></button>
      ${ui.zeigeZuletzt ? `<ul class="ek-zeilen">${zuletzt.map(e => `<li class="ek-zeile"><span class="ek-text"><span class="ek-name ek-durch">${esc(e.name)}</span>${e.menge ? `<span class="ek-menge">${esc(e.menge)}</span>` : ''}</span>
        <button type="button" class="sek klein" data-ek="zurueck" data-id="${esc(e.id)}">↺ ${esc(t('einkauf.zurueck'))}</button></li>`).join('')}</ul>` : ''}</section>`;
  }
  return (filterSchluessel() ? '' : rotierHtml(liste)) + vorherHtml(liste) + notizLeisteHtml(liste) + h;
}

function gruppenWahl(liste) {
  const sichtbar = liste.bloecke.filter(b => E.blockSichtbar(liste, b.id));
  // Gruppen der ersten Ebene; ist eine gewählt, dahinter auch ihre Untergruppen (so ist jede erreichbar)
  const kette = ui.block ? E.blockKette(liste, ui.block).map(b => b.id) : [];
  const alle = gruppenOptionen(liste).slice(1).map(([id]) => sichtbar.find(b => b.id === id))
    .filter(b => b && ((b.eltern ?? null) === null || b.id === ui.block || kette.includes(b.eltern)));
  const chip = (b, name) => `<button type="button" class="chip" data-ek="gruppe" data-id="${esc(b.id)}" aria-pressed="${ui.block === b.id}">${esc(name)}</button>`;
  return `<div class="chips ek-gruppen" role="group" aria-label="${esc(t('einkauf.gruppeWahl'))}">
    <button type="button" class="chip" data-ek="gruppe" data-id="" aria-pressed="${!ui.block}">${esc(t('einkauf.ohneGruppe'))}</button>
    <button type="button" class="chip" data-ek="neueGruppe">＋ ${esc(t('einkauf.neueGruppe'))}</button>
    ${alle.map(b => chip(b, E.blockPfad(liste, b.id).join(' › '))).join('')}</div>`;
}

// Platzhalter der Eingabe: zeigt, wohin der neue Eintrag kommt
function eingabeText(liste) {
  const b = ui.block && liste && E.blockSichtbar(liste, ui.block) ? E.blockPfad(liste, ui.block).join(' › ') : '';
  return b ? t('einkauf.platzhalterGruppe', { name: b }) : t('einkauf.platzhalter');
}

// Ein Vorschlag mit der Abteilung klein darunter, damit man nicht blind wählt. `abt` nur bei Varianten (bestimmt, wo der Eintrag
// landet); sonst zählt die Abteilung der Vorgabe. Wurde der Dialog aus einer anderen Abteilung geöffnet (`hier`), landet der
// Eintrag dort – deshalb steht dann „sonst: …“ davor.
function vorschlagChip(aktion, name, { abt = '', hier = '', text = name, klasse = '' } = {}) {
  const vorgabe = abt || Z.katalog[E.normalform(name)]?.abt || '';
  const wo = E.abtIds(Z).includes(vorgabe) ? abtName(vorgabe) : '';
  const zeile = wo && !abt && hier && hier !== vorgabe ? t('einkauf.sonstAbt', { abt: wo }) : wo;
  return `<button type="button" class="chip${klasse}" data-ek="${aktion}" data-name="${esc(name)}"${abt ? ` data-abt="${esc(abt)}"` : ''}${zeile ? ` aria-label="${esc(t('einkauf.variante', { name: text, abt: zeile }))}"` : ''}><span class="ek-vn">${esc(text)}</span>${zeile ? `<span class="ek-va">${esc(zeile)}</span>` : ''}</button>`;
}

// Vorschläge unter dem Eingabefeld: oben (Standard) oder im Dialog „Neuer Eintrag“ (praefix 'n', eigener Text und eigene Rückfrage)
function vorschlagHtml(text = ui.text, frage = ui.frage, praefix = '') {
  const liste = aktuelleListe();
  if (!liste || einfach(liste)) return '';
  const ak = n => praefix ? praefix + n[0].toUpperCase() + n.slice(1) : n;
  if (frage && !frage.abtWahl) {
    return `<div class="ek-frage"><p>${esc(t('einkauf.meintest', { name: frage.vorschlag }))}</p>
      <div class="knoepfe"><button type="button" class="sek klein" data-ek="${ak('neuAnlegen')}">${esc(t('einkauf.neuAnlegen', { name: frage.name }))}</button>
      <button type="button" class="prim klein" data-ek="${ak('meinteJa')}">${esc(t('einkauf.jaName', { name: frage.vorschlag }))}</button></div></div>`;
  }
  if (frage?.abtWahl) { // „Leberwurst in anderer Abteilung“: Abteilung wählen und hinzufügen
    const va = E.vorgabeVarianten(Z, E.katalogSchluessel(Z.katalog, frage.name));
    const opt = abtAuswahl(liste).filter(a => !va.includes(a)).map(a => [a, abtName(a)]);
    if (va.length) opt.unshift(['', t('einkauf.abteilung') + ' …']); // bekanntes Produkt: erst bewusst wählen, sonst zieht es nirgendwohin um
    const tipp = va.length ? null : E.abteilungVorschlag(frage.name); // neues Produkt: die automatisch erkannte Abteilung vorauswählen
    return `<div class="ek-frage"><p>${esc(t('einkauf.abtWelche', { name: frage.name }))}</p>
      <select id="${praefix ? 'ekNAbtWahl' : 'ekAbtWahl'}" aria-label="${esc(t('einkauf.abteilung'))}">${optionen(opt, opt.some(o => o[0] === tipp) ? tipp : opt[0]?.[0] ?? '')}</select>
      ${va.length ? `<label class="schalter ek-klein"><input type="checkbox" id="ekAbtDazu"> ${esc(t('einkauf.abtBleibt'))}</label>` : ''}
      <div class="knoepfe"><button type="button" class="sek klein" data-ek="${ak('abtWahlNein')}">${esc(t('app.abbrechen'))}</button>
      <button type="button" class="prim klein" data-ek="${ak('abtWahlOk')}">＋ ${esc(t('einkauf.hinzufuegen'))}</button></div></div>`;
  }
  const p = E.parseMenge(text);
  const vs = E.vorschlaege(Z.katalog, p.name, 6);
  const k = E.katalogSchluessel(Z.katalog, p.name);
  // Kommt ein Produkt in mehreren Abteilungen vor (z. B. Leberwurst von der Theke und aus dem Kühlregal), gibt es je Abteilung einen Vorschlag
  const hier = praefix ? dz?.abt ?? '' : '';
  let h = vs.map(n => {
    const va = E.vorgabeVarianten(Z, E.normalform(n));
    const art = E.abtVonArt(Z, E.artVon(liste)), passend = va.filter(a => art.includes(a));
    return va.length > 1
      ? (passend.length ? passend : va).map(a => vorschlagChip(ak('vorschlag'), n, { abt: a })).join('')
      : vorschlagChip(ak('vorschlag'), n, { hier });
  }).join('');
  if (k && !vs.some(n => E.normalform(n) === k)) {
    const a = E.aehnlich(Z.katalog, p.name);
    if (a && !vs.includes(a)) h += vorschlagChip(ak('vorschlag'), a, { hier, text: t('einkauf.meintestKurz', { name: a }), klasse: ' ek-aehnlich' });
  }
  const abtOffen = !!praefix && !!dz?.abtAn; // Abteilungs-Auswahl im Dialog schon offen: die beiden Chips braucht es dann nicht
  if (!abtOffen && k && !Z.katalog[k] && !E.vorschlaege(Z.katalog, p.name, 1, { nurDirekt: true }).length) h += `<button type="button" class="chip ek-andere" data-ek="${ak('andereAbt')}" data-name="${esc(p.name.trim())}">${esc(t('einkauf.abtWaehlen', { name: p.name.trim() }))}</button>`; // neues Produkt: gleich sagen, wo man es findet
  if (!abtOffen && k && Z.katalog[k]) h += `<button type="button" class="chip ek-andere" data-ek="${ak('andereAbt')}" data-name="${esc(Z.katalog[k].name)}">${esc(t('einkauf.andereAbt', { name: Z.katalog[k].name }))}</button>`;
  return h ? `<div class="chips ek-vorschlaege">${h}</div>` : '';
}

// Alles, was die Kopfzeile der Seite (Eingabe, Ansicht, Läden) bestimmt: ändert es sich, muss die ganze Seite neu gezeichnet werden
const kopfSignatur = () => {
  const l = aktuelleListe();
  return l ? JSON.stringify([l.id, l.farbe, l.schema, ansichtVon(l), Z.laden, Z.laeden.map(x => [x.id, x.name])]) : 'keine';
};

export function zeichneEinkaufen() {
  if (!Z) return `<p id="ekLaedt" class="leise mitte">${esc(t('einkauf.laedt'))}</p>`;
  ui.kopfSig = kopfSignatur();
  const liste = aktuelleListe();
  if (!liste) return `<section class="karte"><p>${esc(t('einkauf.keineListe'))}</p><button class="prim breit" data-ek="neueListe">${esc(t('einkauf.neueListe'))}</button></section>`;
  const rund = ansichtVon(liste) === 'rundgang', za = ansichtVon(liste) === 'za';
  const laden = liste.schema === 'supermarkt' && rund;
  return `${eingabeOben() ? `<section class="karte ek-eingabe" style="--lf:${esc(liste.farbe)}">
      <form id="ekForm" autocomplete="off"><div class="reihe"><input id="ekText" type="text" value="${esc(ui.text)}" placeholder="${esc(eingabeText(liste))}" enterkeyhint="done" autocapitalize="sentences" autocomplete="off" aria-label="${esc(t('einkauf.platzhalter'))}">
      <button type="submit" class="prim" aria-label="${esc(t('einkauf.hinzufuegen'))}">＋</button></div></form>
      <div id="ekVorschlaege">${vorschlagHtml()}</div>
      <div id="ekGruppen">${gruppenWahl(liste)}</div>
    </section>` : ''}
    ${eingabeOben() ? '' : `<input id="ekSuche" class="ek-suche" type="search" value="${esc(ui.suche)}" placeholder="${esc(t('einkauf.suche'))}" aria-label="${esc(t('einkauf.suche'))}" autocomplete="off" enterkeyhint="search">`}
    <div class="ek-leiste">
      ${einfach(liste) ? '' : `<div class="segment" role="group"><button type="button" data-ek="ansicht" data-wert="block" aria-pressed="${ansichtVon(liste) === 'block'}">${esc(t('einkauf.ansichtGruppen'))}</button>
      <button type="button" data-ek="ansicht" data-wert="rundgang" aria-pressed="${rund}">${esc(t(E.artVon(liste) === 'supermarkt' ? 'einkauf.ansichtRundgang' : 'einkauf.ansichtAbt'))}</button>
      <button type="button" data-ek="ansicht" data-wert="${ansichtVon(liste) === 'az' ? 'za' : 'az'}" aria-pressed="${abisz(liste)}">${esc(t(za ? 'einkauf.ansichtZA' : 'einkauf.ansichtAZ'))}</button></div>`}
      ${laden ? `<span class="ek-ladenwahl"><select id="ekLaden" data-ek-laden aria-label="${esc(t('einkauf.laden'))}">${Z.laeden.map(l => `<option value="${esc(l.id)}"${l.id === Z.laden ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}<option value="__neu">＋ ${esc(t('einkauf.ladenNeu'))}</option></select>
        <button type="button" class="sek klein" data-ek="ladenReihe" aria-label="${esc(t('einkauf.reihenfolge'))}">⇅</button></span>` : ''}
      <button type="button" class="sek klein" data-ek="mehr" aria-label="${esc(t('einkauf.mehr'))}">⋯</button>
    </div>
    <div id="ekListe">${listeHtml()}</div>`;
}

const neuListe = () => { const e = $('#ekListe'); if (e) e.innerHTML = listeHtml(); };
const neuVorschlag = () => { const e = $('#ekVorschlaege'); if (e) e.innerHTML = vorschlagHtml(); };
const neuGruppen = () => {
  const l = aktuelleListe(), e = $('#ekGruppen');
  if (e && l) e.innerHTML = gruppenWahl(l);
  const eingabe = $('#ekText'); if (eingabe && l) eingabe.placeholder = eingabeText(l);
};
const alles = () => { speichere(); H.neuZeichnen(); };

// ---------- Hinweis unten mit „Rückgängig“ ----------

function toast(text, aktionText, aktion, sek = 8) {
  let el = $('#ekToast');
  if (!el) { el = document.createElement('div'); el.id = 'ekToast'; el.className = 'ek-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = `<span>${esc(text)}</span>${aktionText ? `<button type="button" data-ek="toastAktion">${esc(aktionText)}</button>` : ''}`;
  el._aktion = aktion;
  el.hidden = false;
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => { el.hidden = true; }, sek * 1000);
}

// ---------- Dialoge ----------

const dlgEl = () => $('#dlg');
function dialog(html) {
  const d = dlgEl();
  d.innerHTML = html;
  d.onclose = null;
  if (!d.open) d.showModal();
}
const schliesse = () => { const d = dlgEl(); if (d.open) d.close(); };

// Dialog bleibt oben im sichtbaren Bereich, auch wenn bei offener Tastatur die Seite „verschoben“ wird (Handy): bei jeder Änderung des
// sichtbaren Bereichs (visualViewport) um dessen Versatz nachrücken. Solange ein Feld im Dialog den Fokus hat (Tastatur offen), wird zusätzlich
// das Scrollen des Hintergrunds gesperrt; bei geschlossener Tastatur bleibt es erlaubt (Dieters Wunsch).
const fensterAlle = () => [dlgEl(), $('#abtwahl')].filter(Boolean);
const oberstes = () => fensterAlle().filter(d => d.open).at(-1) ?? null;
function dlgLage() {
  const vv = window.visualViewport;
  for (const d of fensterAlle()) {
    const versatz = d.open && vv ? Math.round(vv.offsetTop) : 0;
    d.style.transform = versatz > 1 ? `translateY(${versatz}px)` : '';
  }
}
const feldImDialogAktiv = () => { const d = oberstes(), a = document.activeElement; return !!(d && a && d.contains(a) && a.matches('input, select, textarea')); };
function dlgScrollSperre(ev) {
  if (!feldImDialogAktiv()) return;
  const r = oberstes().getBoundingClientRect(), p = ev.touches?.[0];
  if (p && (p.clientX < r.left || p.clientX > r.right || p.clientY < r.top || p.clientY > r.bottom) && ev.cancelable) ev.preventDefault();
}
const optionen = (liste, aktuell) => liste.map(([wert, name]) => `<option value="${esc(wert)}"${wert === aktuell ? ' selected' : ''}>${esc(name)}</option>`).join('');
const gruppenOptionen = (liste, ausser) => {
  const opt = [['', t('einkauf.ohneGruppe')]];
  const sammle = (eltern, tiefe) => {
    for (const b of liste.bloecke.filter(x => (x.eltern ?? null) === eltern && !x.archiviert && x.id !== ausser)) {
      opt.push([b.id, '— '.repeat(tiefe) + b.name]); sammle(b.id, tiefe + 1);
    }
  };
  sammle(null, 0);
  return opt;
};

let dz = null; // Zustand des geöffneten Dialogs

function listeDialog(liste) {
  dz = { art: 'liste', id: liste?.id ?? null, farbe: liste?.farbe ?? E.FARBEN[E.aktiveListen(Z).length % E.FARBEN.length], schema: liste?.schema ?? 'supermarkt' };
  dialog(`<h2>${esc(liste ? t('einkauf.listeBearbeiten') : t('einkauf.neueListe'))}</h2>
    <div class="feldzeile"><label for="ekLName">${esc(t('einkauf.name'))}</label><input id="ekLName" value="${esc(liste?.name ?? '')}" autocomplete="off"></div>
    <label>${esc(t('einkauf.farbe'))}</label>
    <div class="chips" data-ek-gruppe="farbe">${E.FARBEN.map(f => `<button type="button" class="chip ek-farbe" data-ek="farbeWahl" data-wert="${f}" style="--lf:${f}" aria-pressed="${f === dz.farbe}" aria-label="${f}"><i class="ek-punkt"></i></button>`).join('')}</div>
    <label>${esc(t('einkauf.art'))}</label>
    <div class="segment ek-art" role="group"><button type="button" class="ek-artein" data-ek="schemaWahl" data-wert="einfach" aria-pressed="${dz.schema === 'einfach'}">${esc(t('einkauf.artEinfach'))}</button>
    ${E.ARTEN.map(a => `<button type="button" data-ek="schemaWahl" data-wert="${a}" aria-pressed="${dz.schema === a}">${esc(artName(a))}</button>`).join('')}</div>
    <label class="schalter"><input type="checkbox" id="ekLPrivat"${liste?.privat ? ' checked' : ''}> ${esc(t('einkauf.privat'))}</label>
    <p class="leise">${esc(t('einkauf.privatHinweis'))}</p>
    <div class="knoepfe">${liste ? `<button type="button" class="gefahr" data-ek="listeArchivieren">${esc(t('einkauf.archivieren'))}</button>` : ''}
    <button type="button" class="sek" data-ek="schliessen">${esc(t('app.abbrechen'))}</button><button type="button" class="prim" data-ek="listeSpeichern">${esc(t('einkauf.speichern'))}</button></div>`);
  setTimeout(() => { if (!liste) $('#ekLName')?.focus(); }, 50);
}

// Knöpfe „Ganz nach oben / Höher / Tiefer“ im Fenster einer bestehenden Gruppe (an den Enden gesperrt)
const verschiebeHtml = (liste, id) => {
  const l = E.blockLage(liste, id);
  return `<label>${esc(t('einkauf.gruppeReihenfolge'))}</label>
    <div class="knoepfe ek-verschieben"><button type="button" class="sek klein" data-ek="gruppeOben" ${l.oben ? 'disabled' : ''}>⤒ ${esc(t('einkauf.ganzOben'))}</button>
    <button type="button" class="sek klein" data-ek="gruppeHoch" ${l.oben ? 'disabled' : ''}>▲ ${esc(t('einkauf.hoeher'))}</button>
    <button type="button" class="sek klein" data-ek="gruppeRunter" ${l.unten ? 'disabled' : ''}>▼ ${esc(t('einkauf.tiefer'))}</button></div>
    <p class="leise">${esc(t('einkauf.gruppeReihenfolgeHinweis'))}</p>`;
};

function gruppeDialog(blockId, eltern) {
  const liste = aktuelleListe();
  const b = blockId ? liste.bloecke.find(x => x.id === blockId) : null;
  dz = { art: 'gruppe', id: blockId };
  dialog(`<h2>${esc(b ? t('einkauf.gruppeBearbeiten') : t('einkauf.neueGruppe'))}</h2>
    <div class="feldzeile"><label for="ekGName">${esc(t('einkauf.name'))}</label><input id="ekGName" value="${esc(b?.name ?? '')}" placeholder="${esc(t('einkauf.gruppeBeispiel'))}" autocomplete="off"></div>
    <div class="feldzeile"><label for="ekGNotiz">${esc(t('einkauf.notiz'))}</label><input id="ekGNotiz" value="${esc(b?.notiz ?? '')}" placeholder="${esc(t('einkauf.gruppenNotizBeispiel'))}" autocomplete="off"></div>
    ${b ? `<div id="ekGVerschieben">${verschiebeHtml(liste, b.id)}</div>` : ''}
    ${b ? '' : `<div class="feldzeile"><label for="ekGEltern">${esc(t('einkauf.untergruppeVon'))}</label><select id="ekGEltern">${optionen(gruppenOptionen(liste), eltern ?? '')}</select></div>`}
    <div class="knoepfe">${b ? `<button type="button" class="sek" data-ek="untergruppe" data-id="${esc(b.id)}">＋ ${esc(t('einkauf.untergruppe'))}</button>
      <button type="button" class="gefahr" data-ek="gruppeArchivieren">${esc(t('einkauf.archivieren'))}</button>` : ''}
    <button type="button" class="sek" data-ek="schliessen">${esc(t('app.abbrechen'))}</button><button type="button" class="prim" data-ek="gruppeSpeichern">${esc(t('einkauf.speichern'))}</button></div>`);
  setTimeout(() => $('#ekGName')?.focus(), 50);
}

// ---------- Vorgaben-Editor ----------

// Alphabetisch für die Anzeige („Sonstiges“ am Ende). Nur eine Kopie: die gespeicherte Reihenfolge (Rundgang) bleibt, wie sie ist.
const sortAbt = ids => [...ids].sort((a, b) => (a === 'sonstiges') - (b === 'sonstiges') || abtName(a).localeCompare(abtName(b), locale()));
const alleAbt = () => sortAbt(E.abtIds(Z));
// Abteilungs-Feld in einem Dialog: ein Knopf, der die eigene Auswahlliste öffnet. „value“ wie bei einem Auswahlfeld.
const abtFeld = (attribute, wert, leerText) => `<button type="button" class="ek-abtfeld" ${attribute} data-ek="abtFeld" data-leer="${esc(leerText)}" value="${esc(wert)}">${esc(wert ? abtName(wert) : leerText)}</button>`;
const artName = a => t('einkauf.art' + ({ supermarkt: 'Super', wochenmarkt: 'Wochenmarkt', metzger: 'Metzger', apotheke: 'Apotheke', drogerie: 'Drogerie', baumarkt: 'Bau' }[a] ?? 'Super'));
// Abteilungen für Auswahllisten: nur die zur Art der Liste passenden, alphabetisch; „Sonstiges“ am Ende (mit „auch“ = zusätzlich eine bereits gesetzte Abteilung)
const abtAuswahl = (liste, auch = null) => {
  const l = E.abtVonArt(Z, E.artVon(liste));
  if (auch && auch !== 'sonstiges' && !l.includes(auch) && E.abtIds(Z).includes(auch)) l.push(auch);
  return [...l.sort((a, b) => abtName(a).localeCompare(abtName(b), locale())), 'sonstiges'];
};
const abtNamen = () => Object.fromEntries(E.abtIds(Z).map(id => [id, abtName(id)]));
// Abteilung mit diesem Namen suchen oder neu anlegen (für die Art der Liste); gibt die Kennung zurück
function abtAnlegen(name, liste) {
  const art = E.artVon(liste);
  const da = E.abteilungenListe(Z).find(a => E.normalform(abtName(a.id)) === E.normalform(name));
  if (!da) return E.neueAbteilung(Z, name, [art], abtNamen());
  if (da.id !== 'sonstiges' && !da.arten.includes(art)) E.setzeAbteilungenListe(Z, E.abteilungenListe(Z).map(a => ({ ...a, name: abtName(a.id), arten: a.id === da.id ? [...a.arten, art] : a.arten })));
  return da.id;
}

function vorgabenListeHtml() {
  const k = E.normalform(dz.suche ?? '');
  const passtFilter = v => !dz.filter || (dz.filter === '__keine' ? !v.abt : dz.filter === '__selten' ? (v.n ?? 0) <= 1 : v.abt === dz.filter);
  const abc = (a, b) => a[1].name.localeCompare(b[1].name, locale());
  const alle = Object.entries(Z.katalog)
    .filter(([schl, v]) => (!k || schl.includes(k) || v.auch?.some(a => E.normalform(a).includes(k))) && passtFilter(v))
    .sort(dz.sort === 'selten' ? (a, b) => (a[1].n ?? 0) - (b[1].n ?? 0) || abc(a, b) : dz.sort === 'oft' ? (a, b) => (b[1].n ?? 0) - (a[1].n ?? 0) || abc(a, b) : abc);
  const max = 60;
  if (!alle.length) return `<p class="leise">${esc(t('einkauf.vorgabenNichts'))}</p>`;
  return `<ul class="ek-vliste">${alle.slice(0, max).map(([schl, v]) => `<li><button type="button" class="ek-vzeile" data-ek="vorgabeWahl" data-key="${esc(schl)}"><span class="ek-name">${esc(v.name)}</span>${v.menge ? `<span class="ek-menge">${esc(v.menge)}</span>` : ''}<span class="ek-anz" title="${esc(t('einkauf.vorgabeAnzahlTitel'))}">${v.n ?? 0}×</span><span class="ek-pfad">${esc(v.abt ? abtName(v.abt) : t('einkauf.abtUnbekannt'))}${v.auch?.length ? esc(' · = ' + v.auch.join(', ')) : ''}</span></button></li>`).join('')}</ul>
    ${alle.length > max ? `<p class="leise">${esc(t('einkauf.vorgabenMehr', { n: alle.length - max }))}</p>` : ''}`;
}

function vorgabenDialog() {
  const alt = dz?.art?.startsWith('vorgabe') ? dz : {};
  dz = { art: 'vorgaben', suche: alt.suche ?? '', filter: alt.filter ?? '', sort: alt.sort ?? '' };
  dialog(`<h2>${esc(t('einkauf.vorgabenTitel'))}</h2><p class="leise">${esc(t('einkauf.vorgabenHinweis'))}</p>
    <input id="ekVSuche" type="search" value="${esc(dz.suche)}" placeholder="${esc(t('einkauf.vorgabenSuche'))}" autocomplete="off">
    <select id="ekVFilter" aria-label="${esc(t('einkauf.abteilung'))}"><option value="">${esc(t('einkauf.vorgabenAlle'))}</option><option value="__keine">${esc(t('einkauf.vorgabenOhneAbt'))}</option><option value="__selten">${esc(t('einkauf.vorgabenSelten'))}</option>${optionen(alleAbt().map(a => [a, abtName(a)]), dz.filter)}</select>
    <select id="ekVSort" aria-label="${esc(t('einkauf.sortierung'))}">${optionen([['', t('einkauf.sortAbc')], ['selten', t('einkauf.sortSelten')], ['oft', t('einkauf.sortOft')]], dz.sort)}</select>
    <div id="ekVListe" class="ek-vscroll">${vorgabenListeHtml()}</div>
    <div class="knoepfe"><button type="button" class="sek" data-ek="abtVerwalten">${esc(t('einkauf.abtVerwalten'))}</button>
    <button type="button" class="sek" data-ek="vorgabeNeu">＋ ${esc(t('einkauf.vorgabeNeu'))}</button>
    <button type="button" class="prim" data-ek="schliessen">${esc(t('app.schliessen'))}</button></div>`);
}

// Abteilungen verwalten: umbenennen, neue anlegen, Ladenarten festlegen (eine Abteilung kann mehrere haben), nicht mehr gebrauchte löschen
function artChips(id, arten) {
  return `<div class="ek-artchips" role="group" aria-label="${esc(t('einkauf.abtArten'))}">${E.ARTEN.map(a => `<button type="button" class="chip klein" data-ek="abtArt" data-id="${esc(id)}" data-art="${a}" aria-pressed="${arten.includes(a)}">${esc(artName(a))}</button>`).join('')}</div>`;
}
let abtVonMenue = false; // aus dem Menü geöffnet: „Abbrechen“ und „Speichern“ schließen, statt zur Vorgabenliste zu gehen
function abtVerwaltung(liste, neuArten) {
  dz = { art: 'abtVerw', liste: liste ?? E.abteilungenListe(Z).map(a => ({ ...a, name: abtName(a.id) })), neuArten: neuArten ?? ['supermarkt'] };
  dialog(`<h2 tabindex="-1" autofocus>${esc(t('einkauf.abtVerwalten'))}</h2><p class="leise">${esc(t('einkauf.abtVerwaltenHinweis'))}</p>
    <input id="ekASuche" class="ek-suche" type="search" placeholder="${esc(t('einkauf.abtSuche'))}" aria-label="${esc(t('einkauf.abtSuche'))}" autocomplete="off" enterkeyhint="search">
    <div class="ek-abtneu"><label for="ekANeu">＋ ${esc(t('einkauf.abtNeu'))}</label>
    <div class="reihe"><input id="ekANeu" placeholder="${esc(t('einkauf.abtNeuBeispiel'))}" autocomplete="off" style="flex:1">
    <button type="button" class="prim" data-ek="abtNeu" aria-label="${esc(t('einkauf.anlegen'))}">＋</button></div>
    ${artChips('__neu', dz.neuArten)}</div>
    <h3 class="ek-abtkopf">${esc(t('einkauf.abtVorhanden'))}</h3>
    <p class="leise" id="ekANichts" hidden>${esc(t('einkauf.abtNichts'))}</p>
    <ul class="ek-abtliste">${[...dz.liste].sort((a, b) => (a.id === 'sonstiges') - (b.id === 'sonstiges') || a.name.localeCompare(b.name, locale())).map(a => `<li><input class="ek-abtname" data-id="${esc(a.id)}" value="${esc(a.name)}" aria-label="${esc(t('einkauf.name'))}" autocomplete="off">
      ${a.id === 'sonstiges' ? '<span class="ek-abtplatz"></span>' : `<button type="button" class="gefahr klein" data-ek="abtLoeschenFrage" data-id="${esc(a.id)}" aria-label="${esc(t('einkauf.abtLoeschen', { name: a.name }))}">✕</button>`}
      ${a.id === 'sonstiges' ? '' : artChips(a.id, artenVon(a))}</li>`).join('')}</ul>
    <div class="knoepfe"><button type="button" class="sek" data-ek="${abtVonMenue ? 'schliessen' : 'vorgabenEditor'}">${esc(t('app.abbrechen'))}</button>
    <button type="button" class="prim" data-ek="abtSpeichern">${esc(t('einkauf.speichern'))}</button></div>`);
}
const artenVon = a => E.artenVon(a);
// Suche im Abteilungen-Dialog: nur aus- und einblenden, sonst ginge Umgetipptes verloren. Beim Suchen weicht „Neue Abteilung“.
function abtFiltern(text) {
  const k = E.normalform(text);
  let n = 0;
  for (const li of dlgEl().querySelectorAll('.ek-abtliste li')) {
    li.hidden = !!k && !E.normalform(li.querySelector('.ek-abtname').value).includes(k);
    if (!li.hidden) n++;
  }
  $('#ekANichts').hidden = n > 0;
  dlgEl().querySelector('.ek-abtneu').hidden = !!k;
}
// Eingaben (geänderte Namen) in die Arbeitskopie übernehmen
function abtEingabenLesen() {
  for (const el of dlgEl().querySelectorAll('.ek-abtname')) {
    const a = dz.liste.find(x => x.id === el.dataset.id);
    if (a && el.value.trim()) a.name = el.value.trim();
  }
}
// Rückfrage beim Löschen einer Abteilung (aus „Abteilungen verwalten“): Einträge verschieben, ohne Abteilung stehen lassen oder mitlöschen
function abtLoeschenDialog(id) {
  const liste = dz.liste;
  const a = liste.find(x => x.id === id);
  if (!a) return;
  dz = { art: 'abtLoeschen', id, liste };
  const n = E.abteilungNutzung(Z, id);
  const ziele = liste.filter(x => x.id !== id && x.id !== 'sonstiges').sort((x, y) => x.name.localeCompare(y.name, locale())).map(x => [x.id, x.name]).concat([['sonstiges', abtName('sonstiges')]]);
  dialog(`<h2>${esc(t('einkauf.abtLoeschen', { name: a.name }))}</h2><p>${esc(t('einkauf.abtLoeschenWas'))}</p><p class="leise">${esc(t('einkauf.abtLoeschenZahl', n))}</p>
    <label class="schalter"><input type="radio" name="ekAModus" value="verschieben" checked> ${esc(t('einkauf.abtLoeschenVerschieben'))}</label>
    <select id="ekAZiel" aria-label="${esc(t('einkauf.abtZiel'))}">${optionen(ziele, 'sonstiges')}</select>
    <label class="schalter"><input type="radio" name="ekAModus" value="keine"> ${esc(t('einkauf.abtLoeschenKeine'))}</label>
    <label class="schalter"><input type="radio" name="ekAModus" value="loeschen"> ${esc(t('einkauf.abtLoeschenAlle'))}</label>
    <div class="knoepfe"><button type="button" class="sek" data-ek="abtVerwalten">${esc(t('app.abbrechen'))}</button>
    <button type="button" class="gefahr" data-ek="abtLoeschenJa">${esc(t('einkauf.vorgabeLoeschen'))}</button></div>`);
}

function vorgabeDialog(key, opt = {}) { // opt.ausNeu: aus dem Dialog „Neuer Eintrag“ geöffnet (danach geht es dorthin zurück, Speichern setzt den Artikel gleich auf die Liste)
  const v = key ? Z.katalog[key] : null;
  if (key && !v) return;
  dz = { art: 'vorgabe', key, suche: dz?.suche ?? '', filter: dz?.filter ?? '', sort: dz?.sort ?? '', ausNeu: opt.ausNeu ?? null };
  dialog(`<h2>${esc(opt.ausNeu ? t(v ? 'einkauf.artikelAendern' : 'einkauf.artikelNeu') : v ? t('einkauf.vorgabeBearbeiten') : t('einkauf.vorgabeNeu'))}</h2>
    <div class="feldzeile"><label for="ekVName">${esc(t('einkauf.name'))}</label><input id="ekVName" value="${esc(v?.name ?? opt.name ?? '')}" autocomplete="off"></div>
    <div class="feldzeile"><label for="ekVAbt">${esc(t('einkauf.abteilung'))}</label>${abtFeld('id="ekVAbt"', v?.abt ?? '', t('einkauf.abtUnbekannt'))}</div>
    <div class="feldzeile"><label for="ekVWeitere">${esc(t('einkauf.abtWeitere'))}</label><span class="chips">${v ? E.vorgabeVarianten(Z, key).filter(a => a !== v.abt).map(a => `<button type="button" class="chip" data-ek="vorgabeWeitereWeg" data-abt="${esc(a)}" title="${esc(t('einkauf.weitereWeg'))}">${esc(abtName(a))} ✕</button>`).join('') : ''}
      ${abtFeld('id="ekVWeitere"', '', '＋ ' + t('einkauf.weitereDazu'))}</span></div>
    <div class="feldzeile"><label for="ekVAuch">${esc(t('einkauf.vorgabeAuch'))}</label><textarea id="ekVAuch" rows="2" placeholder="${esc(t('einkauf.vorgabeAuchBeispiel'))}" autocomplete="off">${esc((v?.auch ?? []).join('\n'))}</textarea></div>
    <div class="feldzeile"><label for="ekVMenge">${esc(t('einkauf.vorgabeMenge'))}</label><input id="ekVMenge" value="${esc(v?.menge ?? opt.menge ?? '')}" placeholder="${esc(t('einkauf.mengeBeispiel'))}" autocomplete="off"></div>
    ${v ? `<p class="leise">${esc(t('einkauf.vorgabeBenutzt', { n: v.n ?? 0, wann: v.zuletzt ? new Date(v.zuletzt).toLocaleDateString(locale()) : '–' }))}</p>` : ''}
    <p id="ekVFehler" class="leise" role="alert"></p>
    <div class="knoepfe">${v && !opt.ausNeu ? `<button type="button" class="gefahr" data-ek="vorgabeLoeschen">${esc(t('einkauf.vorgabeLoeschen'))}</button>` : ''}
    <button type="button" class="sek" data-ek="vorgabeAbbruch">${esc(t('app.abbrechen'))}</button><button type="button" class="prim" data-ek="vorgabeSpeichern">${esc(t(opt.ausNeu ? 'einkauf.speichernHinzu' : 'einkauf.speichern'))}</button></div>`);
  setTimeout(() => { if (!v && !opt.name) $('#ekVName')?.focus(); }, 50);
}

function eintragDialog(id) {
  const liste = aktuelleListe();
  const e = liste.eintraege.find(x => x.id === id);
  if (!e) return;
  dz = { art: 'eintrag', id, abtAlt: e.abt ?? '' };
  const katAbt = Z.katalog[E.katalogSchluessel(Z.katalog, e.name)]?.abt ?? null;
  dialog(`<h2>${esc(t('einkauf.eintragBearbeiten'))}</h2>
    <div class="feldzeile"><label for="ekEName">${esc(t('einkauf.name'))}</label><input id="ekEName" value="${esc(e.name)}" autocomplete="off"></div>
    <div class="reihe"><div style="flex:1"><label for="ekEMenge">${esc(t('einkauf.menge'))}</label><input id="ekEMenge" value="${esc(e.menge)}" placeholder="${esc(t('einkauf.mengeBeispiel'))}" autocomplete="off"></div>
    <div style="flex:1"><label for="ekENotiz">${esc(t('einkauf.notiz'))}</label><input id="ekENotiz" value="${esc(e.notiz)}" placeholder="${esc(t('einkauf.notizBeispiel'))}" autocomplete="off"></div></div>
    <div class="feldzeile"><label for="ekEGruppe">${esc(t('einkauf.gruppe'))}</label><select id="ekEGruppe">${optionen([...gruppenOptionen(liste).map(([w, n]) => [w, w ? E.blockPfad(liste, w).join(' › ') : n]), ['__neu', '＋ ' + t('einkauf.neueGruppe') + ' …']], e.block ?? '')}</select></div>
    <div class="feldzeile" id="ekENeuGruppeZeile" hidden><label for="ekENeuGruppe">${esc(t('einkauf.neueGruppe'))}</label><input id="ekENeuGruppe" placeholder="${esc(t('einkauf.gruppeBeispiel'))}" autocomplete="off" autocapitalize="sentences"></div>
    ${einfach(liste) ? '' : `<div class="feldzeile"><label for="ekEAbt" title="${esc(t('einkauf.abtHinweis'))}">${esc(t('einkauf.abteilung'))}</label>${abtFeld(`id="ekEAbt" title="${esc(t('einkauf.abtHinweis'))}"`, e.abt ?? '', katAbt ? t('einkauf.abtWieVorgabe', { abt: abtName(katAbt) }) : t('einkauf.abtUnbekannt'))}</div>
    ${katAbt ? `<label class="schalter ek-klein"><input type="checkbox" id="ekEAbtDazu"> ${esc(t('einkauf.abtBleibt'))}</label>` : ''}`}
    <label class="schalter"><input type="checkbox" id="ekEPruefen"${e.pruefen ? ' checked' : ''}> ${esc(t('einkauf.pruefenFeld'))}</label>
    <div class="knoepfe"><button type="button" class="sek" data-ek="eintragAbhaken">${esc(t('einkauf.entfernen'))}</button>
    <button type="button" class="sek" data-ek="schliessen">${esc(t('app.abbrechen'))}</button><button type="button" class="prim" data-ek="eintragSpeichern">${esc(t('einkauf.speichern'))}</button></div>`);
}

// ---------- Abteilungs-Auswahlliste (einkauf-abtwahl.js) ----------

// Abteilungsliste mit den angezeigten Namen festschreiben (die Standard-Abteilungen haben bis dahin keinen gespeicherten Namen)
const abtFestigen = () => E.setzeAbteilungenListe(Z, E.abteilungenListe(Z).map(a => ({ ...a, name: abtName(a.id) })));

function abtWahl({ titel, wert = '', leer = [], ids, wahl, geaendert }) {
  abtWahlOeffnen({
    titel, wert, leer, ids, wahl,
    name: abtName,
    anlegen: name => { const id = abtAnlegen(name, aktuelleListe()); speichere(); return id; },
    umbenennen: (id, name) => {
      if (E.abtIds(Z).some(a => a !== id && E.normalform(abtName(a)) === E.normalform(name))) return false;
      E.setzeAbteilungenListe(Z, E.abteilungenListe(Z).map(a => ({ ...a, name: a.id === id ? name : abtName(a.id) })));
      speichere(); neuListe(); return true;
    },
    nutzung: id => E.abteilungNutzung(Z, id),
    ziele: id => alleAbt().filter(a => a !== id).map(a => [a, abtName(a)]),
    loeschen: (id, modus, ziel) => { abtFestigen(); E.loescheAbteilungMit(Z, id, modus, ziel); speichere(); neuListe(); },
    geaendert: () => { neuListe(); abtFelderAuffrischen(); geaendert?.(); },
  });
}

// Nach Umbenennen oder Löschen: den offenen Dialog darunter auf den Stand bringen, ohne Eingetipptes zu verlieren
function abtFelderAuffrischen() {
  if (!dlgEl().open) return;
  if (dz?.art === 'neu') { neuKopf(); neuDialogVorschlaege(); neuDialogAbt(); return; }
  if (dz?.art === 'eintrag') {
    const e = aktuelleListe()?.eintraege.find(x => x.id === dz.id && !x.erledigt);
    if (!e) { schliesse(); return; } // der Eintrag wurde mit seiner Abteilung gelöscht
    const kat = Z.katalog[E.normalform(e.name)]?.abt;
    const feld = $('#ekEAbt');
    if (feld) feld.dataset.leer = kat ? t('einkauf.abtWieVorgabe', { abt: abtName(kat) }) : t('einkauf.abtUnbekannt');
  }
  if (dz?.art === 'vorgabe' && dz.key && !Z.katalog[dz.key]) { vorgabenDialog(); return; }
  for (const b of dlgEl().querySelectorAll('.ek-abtfeld')) {
    if (b.value && !E.abtIds(Z).includes(b.value)) b.value = '';
    b.textContent = b.value ? abtName(b.value) : b.dataset.leer;
  }
  for (const b of dlgEl().querySelectorAll('[data-ek="vorgabeWeitereWeg"]')) {
    if (!E.abtIds(Z).includes(b.dataset.abt)) b.remove(); else b.textContent = abtName(b.dataset.abt) + ' ✕';
  }
}

// Ein Abteilungs-Feld in einem Dialog wurde angetippt
function abtFeldKlick(feld) {
  const liste = aktuelleListe();
  const setzeFeld = w => { feld.value = w; feld.textContent = w ? abtName(w) : feld.dataset.leer; };
  const leer = [['', feld.dataset.leer]];
  if (feld.classList.contains('ek-nabt')) { // Dialog „Neuer Eintrag“: die erste Abteilung gilt für den Eintrag, weitere sind Varianten
    const i = +feld.dataset.i;
    const name = E.parseMenge(dz.text).name.trim(), va = E.vorgabeVarianten(Z, E.katalogSchluessel(Z.katalog, name));
    abtWahl({
      titel: name ? t('einkauf.abtFuer', { name }) : t('einkauf.abtWelcheKurz'),
      wert: feld.value, leer: i > 0 ? leer : [],
      ids: () => abtAuswahl(liste).filter(a => !va.includes(a) && (a === feld.value || !dz.abtWerte.includes(a))),
      wahl: w => { const alle = [...dz.abtWerte]; alle[i] = w; dz.abtWerte = alle.filter(Boolean); neuDialogAbt(); },
    });
    return;
  }
  if (feld.id === 'ekEAbt') {
    const e = liste.eintraege.find(x => x.id === dz.id);
    const kat = () => Z.katalog[E.normalform(e.name)]?.abt ?? null;
    abtWahl({ titel: t('einkauf.abtFuer', { name: e.name }), wert: feld.value, leer, ids: () => abtAuswahl(liste, e.abt).filter(a => a !== kat()), wahl: setzeFeld });
    return;
  }
  const v = dz.key ? Z.katalog[dz.key] : null;
  const weitere = feld.id === 'ekVWeitere';
  abtWahl({
    titel: v ? t('einkauf.abtFuer', { name: v.name }) : t('einkauf.abteilung'),
    wert: feld.value, leer,
    ids: () => weitere ? alleAbt().filter(a => a !== $('#ekVAbt').value && !E.vorgabeVarianten(Z, dz.key).includes(a)) : alleAbt(),
    wahl: setzeFeld,
  });
}

const nochOffen = name => Z.listen.some(l => !einfach(l) && l.eintraege.some(x => !x.erledigt && E.vergleich(x.name) === E.vergleich(name)));

// Nach dem Umbenennen: Soll der alte Name (meist ein Tippfehler) aus den Vorschlägen verschwinden?
function fragAltenNamen(altKey, neuerName) {
  const alt = Z.katalog[altKey];
  if (!alt) return;
  H.bestaetige(t('einkauf.altNameTitel'), `<p>${esc(t('einkauf.altNameText', { name: alt.name, neu: neuerName }))}</p>`, t('einkauf.altNameWeg')).then(ja => {
    const jetzt = Z.katalog[altKey], neuKey = E.katalogSchluessel(Z.katalog, neuerName);
    if (!ja || !jetzt || neuKey === altKey || !Z.katalog[neuKey]) return;
    for (const l of Z.listen) if (!einfach(l)) for (const x of l.eintraege) if (E.normalform(x.name) === altKey) x.name = Z.katalog[neuKey].name;
    E.loescheVorgabe(Z, altKey);
    if (!einkaufTest()) vorratUmbenennen(altKey, jetzt.name, neuKey, Z.katalog[neuKey].name);
    speichere(); neuListe();
  });
}

// Eintrag ohne Abteilung („Abt.?“): Abteilung wählen, die Vorgabenliste merkt sie sich
function abtDialog(id) {
  const liste = aktuelleListe();
  const e = liste.eintraege.find(x => x.id === id);
  if (!e) return;
  abtWahl({
    titel: t('einkauf.abtFuer', { name: e.name }), ids: () => abtAuswahl(liste),
    wahl: w => { E.setzeAbteilung(Z, e.name, w); speichere(); neuListe(); },
  });
}

// Griff im Rundgang angetippt (nicht gezogen): in eine andere Abteilung, wie beim Ziehen mit „Zurück“
function griffAbtDialog(id) {
  const liste = aktuelleListe();
  const e = liste.eintraege.find(x => x.id === id);
  if (!e) return;
  const jetzt = E.abtDesEintrags(Z, e) ?? 'sonstiges';
  abtWahl({ titel: t('einkauf.abtVerschieben', { name: e.name }), wert: jetzt, ids: () => abtAuswahl(liste, e.abt), wahl: w => { if (w !== jetzt) wechsleAbteilung(e.id, e.name, w); } });
}

function ladenDialog(neu) {
  const laden = neu ? null : Z.laeden.find(l => l.id === Z.laden) ?? Z.laeden[0];
  dz = { art: 'laden', neu: !!neu, id: laden?.id ?? null, reihe: neu ? E.abtSuper(Z) : E.reihenfolgeFuer(Z, { schema: 'supermarkt' }).filter(a => E.abtSuper(Z).includes(a)) };
  const zeichneReihe = () => dz.reihe.map((a, i) => `<li><span>${esc(abtName(a))}</span><span class="papierknoepfe">
    <button type="button" class="sek klein" data-ek="ladenHoch" data-i="${i}" aria-label="${esc(t('einkauf.hoch'))}"${i === 0 ? ' disabled' : ''}>▲</button>
    <button type="button" class="sek klein" data-ek="ladenRunter" data-i="${i}" aria-label="${esc(t('einkauf.runter'))}"${i === dz.reihe.length - 1 ? ' disabled' : ''}>▼</button></span></li>`).join('');
  dz.zeichneReihe = zeichneReihe;
  dialog(`<h2>${esc(neu ? t('einkauf.ladenNeu') : t('einkauf.reihenfolgeTitel'))}</h2>
    <label for="ekLadenName">${esc(t('einkauf.ladenName'))}</label><input id="ekLadenName" value="${esc(neu ? '' : laden.name)}" placeholder="${esc(t('einkauf.ladenBeispiel'))}" autocomplete="off">
    <p class="leise">${esc(t('einkauf.reihenfolgeHinweis'))}</p><ul class="mitglieder ek-reihe" id="ekReihe">${zeichneReihe()}</ul>
    <div class="knoepfe">${!neu && Z.laeden.length > 1 ? `<button type="button" class="gefahr" data-ek="ladenLoeschen">${esc(t('einkauf.ladenLoeschen'))}</button>` : ''}
    <button type="button" class="sek" data-ek="schliessen">${esc(t('app.abbrechen'))}</button><button type="button" class="prim" data-ek="ladenSpeichern">${esc(t('einkauf.speichern'))}</button></div>`);
  if (neu) setTimeout(() => $('#ekLadenName')?.focus(), 50);
}

// Menü → Einkaufen: die Einstellungen dieses Teilbereichs (Vorgaben, Abteilungen)
export function einkaufEinstellungen() {
  if (!Z) return `<section class="karte"><p id="ekEinstLaedt" class="leise">${esc(t('einkauf.laedt'))}</p></section>`;
  const wo = neuWo();
  return `<section class="karte"><fieldset class="ek-neuwo"><legend>${esc(t('einkauf.neuWo'))}</legend>
    ${NEU_WO.map(x => `<label class="schalter"><input type="checkbox" data-ek-neuwo="${x}"${wo.includes(x) ? ' checked' : ''}> <span>${esc(t('einkauf.neuWo.' + x))}</span></label>`).join('')}
    <p class="leise" id="ekNeuWoHinweis" role="status">${esc(t('einkauf.neuWoHinweis'))}</p></fieldset></section>
    <section class="karte"><div class="ek-menue">
    <button type="button" class="sek" data-ek="vorgabenEditor">${esc(t('einkauf.vorgabenEditor', { n: Object.keys(Z.katalog).length }))}</button>
    <button type="button" class="sek" data-ek="abtVerwaltenMenue">${esc(t('einkauf.abtVerwalten'))}</button></div><p class="leise">${esc(t('einkauf.einstHinweis'))}</p></section>`;
}

function mehrDialog() {
  const liste = aktuelleListe();
  dz = { art: 'mehr' };
  dialog(`<h2>${esc(t('einkauf.mehr'))}</h2>
    <div class="ek-menue">
      ${eingabeOben() ? '' : `<button type="button" class="sek" data-ek="neueGruppe">＋ ${esc(t('einkauf.neueGruppe'))}</button>`}
      <button type="button" class="sek" data-ek="listeBearb">${esc(t('einkauf.listeBearbeiten'))}</button>
      <button type="button" class="sek" data-ek="archivZeigen">${esc(t('einkauf.archiv'))}</button>
      <button type="button" class="sek" data-ek="textEinfuegen">${esc(t('einkauf.textEinfuegen'))}</button>
      <button type="button" class="sek" data-ek="vorgabenEditor">${esc(t('einkauf.vorgabenEditor', { n: Object.keys(Z.katalog).length }))}</button>
      <button type="button" class="sek" data-ek="vorgabenExport">${esc(t('einkauf.vorgabenExport', { n: Object.keys(Z.katalog).length }))}</button>
      <button type="button" class="sek" data-ek="dateiWaehlen">${esc(t('einkauf.dateiEinspielen'))}</button>
      <button type="button" class="gefahr" data-ek="zuruecksetzen"${S.modus === 'cloud' ? ' disabled' : ''}>${esc(t('einkauf.zuruecksetzen'))}</button>
      ${S.modus === 'cloud' ? `<p class="leise">${esc(t('einkauf.zuruecksetzenGesperrt'))}</p>` : ''}
    </div><input type="file" id="ekDatei" accept=".json,application/json" hidden>
    <div class="knoepfe"><button type="button" class="prim" data-ek="schliessen">${esc(t('app.schliessen'))}</button></div>`);
}

function archivDialog() {
  dz = { art: 'archiv' };
  const eintraege = [];
  for (const l of Z.listen.filter(x => E.sichtbarFuer(Z, x))) {
    if (l.archiviert) eintraege.push({ l, b: null, text: t('einkauf.archivListe', { name: l.name }) });
    else for (const b of l.bloecke.filter(x => x.archiviert)) eintraege.push({ l, b, text: t('einkauf.archivGruppe', { name: E.blockPfad(l, b.id).join(' › '), liste: l.name }) });
  }
  dialog(`<h2>${esc(t('einkauf.archiv'))}</h2><p class="leise">${esc(t('einkauf.archivHinweis'))}</p>
    ${eintraege.length ? `<ul class="mitglieder">${eintraege.map(x => `<li><div>${esc(x.text)}</div><div class="papierknoepfe">
      <button type="button" class="sek klein" data-ek="wiederher" data-liste="${esc(x.l.id)}" data-block="${esc(x.b?.id ?? '')}">${esc(t('einkauf.wiederherstellen'))}</button>
      <button type="button" class="gefahr klein" data-ek="endgueltig" data-liste="${esc(x.l.id)}" data-block="${esc(x.b?.id ?? '')}">${esc(t('einkauf.endgueltigLoeschen'))}</button></div></li>`).join('')}</ul>` : `<p>${esc(t('einkauf.archivLeer'))}</p>`}
    <div class="knoepfe"><button type="button" class="prim" data-ek="schliessen">${esc(t('app.schliessen'))}</button></div>`);
}

function textDialog() {
  const liste = aktuelleListe();
  dz = { art: 'text' };
  dialog(`<h2>${esc(t('einkauf.textEinfuegen'))}</h2><p class="leise">${esc(t('einkauf.textHinweis'))}</p>
    <label for="ekTextFeld">${esc(t('einkauf.textFeld'))}</label><textarea id="ekTextFeld" rows="8" placeholder="${esc(t('einkauf.textBeispiel')).replace(/\n/g, '&#10;')}"></textarea>
    <p class="leise">${esc(t('einkauf.textZiel', { name: liste.name }))}</p>
    <div class="knoepfe"><button type="button" class="sek" data-ek="schliessen">${esc(t('app.abbrechen'))}</button><button type="button" class="prim" data-ek="textSpeichern">${esc(t('einkauf.einfuegen'))}</button></div>`);
}

// ---------- Aktionen ----------

function fuegeEin(text, block = ui.block, abt = null) {
  const liste = aktuelleListe();
  if (!liste || !text.trim()) return;
  const r = E.fuegeHinzu(Z, liste, text, block, abt);
  if (r.art === 'schon') { toast(t('einkauf.schonDa', { name: r.eintrag.name })); return; }
  if (r.art !== 'neu') return;
  E.anDenAnfang(liste, r.eintrag); // das Feld steht oben, also erscheint Neues auch oben
  ui.text = ''; ui.frage = null;
  const eingabe = $('#ekText'); if (eingabe) { eingabe.value = ''; eingabe.focus(); }
  speichere(); neuListe(); neuVorschlag();
  const vorrat = vorratText(r.eintrag.name);
  toast(`✓ ${hinzuText(hinzuInfo(r.eintrag))}${vorrat ? ' — ' + vorrat : ''}`, null, null, vorrat ? 8 : 4); // sofort sichtbar, ohne dass man etwas antippen muss
}

// Liegt davon noch etwas im Vorrat? Dann Bescheid sagen, damit der Vorrat rotiert (erst das Alte verbrauchen)
const vorratText = name => { const was = vorratHinweis(name); return was ? t('einkauf.imVorrat', { was }) : ''; };
const vorratToast = name => { const text = vorratText(name); if (text) toast(text); };

// Kurze Bestätigung für einen gerade hinzugefügten Eintrag: was, wie viel, in welcher Abteilung
function hinzuInfo(e) {
  const a = einfach(aktuelleListe()) ? '' : E.abtDesEintrags(Z, e);
  return { name: e.name, menge: e.menge || '', abt: a && E.abtIds(Z).includes(a) ? abtName(a) : '' };
}
const hinzuText = i => [i.name, i.menge, i.abt].filter(Boolean).join(' · ');

// Eingabe abschicken: bei knapp daneben getipptem Namen erst nachfragen („Meintest du Käse?“), nie stillschweigend zusammenlegen
function abschicken() {
  const text = $('#ekText')?.value ?? '';
  const p = E.parseMenge(text);
  if (!E.normalform(p.name)) return;
  if (!einfach(aktuelleListe()) && !Z.katalog[E.katalogSchluessel(Z.katalog, p.name)]) {
    const a = E.aehnlich(Z.katalog, p.name);
    if (a) { ui.frage = { text, name: p.name.trim(), vorschlag: a }; neuVorschlag(); return; }
  }
  fuegeEin(text);
}

// Eintrag anlegen (oben und im Dialog „Neuer Eintrag“). Gibt { art, eintrag, hinweis } zurück.
function legeAn(text, block, abt, extra = {}) {
  const liste = aktuelleListe();
  const r = E.fuegeHinzu(Z, liste, text, block, abt);
  if (r.art !== 'neu') return { art: r.art, eintrag: r.eintrag };
  if (extra.menge) r.eintrag.menge = extra.menge; // Felder im Dialog gehen vor einer im Text erkannten Menge
  if (extra.notiz) r.eintrag.notiz = extra.notiz;
  if (extra.pruefen) r.eintrag.pruefen = true;
  if (extra.weitere?.length) E.merkeWeitereAbt(Z, r.eintrag.name, extra.weitere); // zweite/dritte Abteilung: nur in der Vorgabe merken
  if (dz?.art === 'neu' && dz.wo === 'oben') E.anDenAnfang(liste, r.eintrag); // oben angetippt: oben einreihen
  ui.frisch = r.eintrag.id;
  clearTimeout(ui.frischTimer);
  ui.frischTimer = setTimeout(() => { ui.frisch = null; document.querySelector('#ekListe .ek-frisch')?.classList.remove('ek-frisch'); }, 2500);
  speichere(); neuListe();
  return { art: 'neu', eintrag: r.eintrag };
}

// Kopf des Dialogs „Neuer Eintrag“: Titel (folgt der gewählten Gruppe), Pfeil „eine Stufe höher“ und die kleine Schaltfläche „＋ Untergruppe“.
// Aus dem Rundgang (Abteilung) heraus gibt es keine Gruppen-Bedienung.
function neuKopfHtml() {
  const liste = aktuelleListe();
  const gruppenOrt = !dz.abt;
  const pfad = dz.block ? E.blockPfad(liste, dz.block).join(' › ') : '';
  const titel = t('einkauf.neuTitelIn', { name: dz.abt ? abtName(dz.abt) : pfad || t('einkauf.ohneGruppe') });
  const hoch = gruppenOrt && dz.block ? `<button type="button" class="sek klein ek-hoch" data-ek="nHoch" aria-label="${esc(t('einkauf.eineStufeHoch'))}" title="${esc(t('einkauf.eineStufeHoch'))}">‹</button>` : '';
  const name = dz.block ? t('einkauf.untergruppe') : t('einkauf.neueGruppe');
  const ug = !gruppenOrt ? '' : dz.ugOffen
    ? `<form id="ekNUGForm" class="reihe ek-nug" autocomplete="off"><input id="ekNUGName" placeholder="${esc(t('einkauf.gruppeBeispiel'))}" aria-label="${esc(name)}" autocapitalize="sentences" enterkeyhint="done" autocomplete="off">
        <button type="submit" class="prim klein">${esc(t('einkauf.anlegen'))}</button><button type="button" class="sek klein" data-ek="nUGnein" aria-label="${esc(t('app.abbrechen'))}">✕</button></form>`
    : `<button type="button" class="ek-nlink" data-ek="nUGauf">${esc(dz.block ? t('einkauf.untergruppeKurz') : '＋ ' + t('einkauf.neueGruppe'))}</button>`;
  return `<div class="ek-nkopf"><h2 id="ekNTitel">${esc(titel)}</h2>${hoch}</div>${ug}`;
}
const neuKopf = () => { const e = $('#ekNKopf'); if (e && dz?.art === 'neu') e.innerHTML = neuKopfHtml(); };

// Abteilungs-Auswahl im Dialog (erscheint nach „＋ X: Abteilung wählen …“, ohne eigene Knöpfe): das erste Feld ist die Abteilung des Eintrags,
// jedes weitere (immer genau ein leeres am Ende) eine mögliche zusätzliche Abteilung, die nur in der Vorgabe gemerkt wird.
function abtBereichHtml() {
  if (!dz?.abtAn) return '';
  const liste = aktuelleListe();
  const name = E.parseMenge(dz.text).name.trim(), k = E.katalogSchluessel(Z.katalog, name);
  const va = k ? E.vorgabeVarianten(Z, k) : [];
  const alle = abtAuswahl(liste).filter(a => !va.includes(a));
  if (!alle.length) return '';
  const tipp = va.length ? null : E.abteilungVorschlag(name); // neues Produkt: automatisch erkannte Abteilung vorauswählen
  let w = dz.abtWerte.filter(a => alle.includes(a));
  if (!w.length) w = [va.length ? '' : alle.includes(tipp) ? tipp : alle[0]]; // bekanntes Produkt: nichts vorauswählen
  if (w[0] && w.length < alle.length) w.push('');
  dz.abtWerte = w;
  const sel = w.map((wert, i) => abtFeld(`data-i="${i}" aria-label="${esc(i ? t('einkauf.abtWeitereOpt') : t('einkauf.abteilung'))}"`, wert, i ? t('einkauf.abtWeitereOpt') : t('einkauf.abteilung')).replace('class="ek-abtfeld"', 'class="ek-abtfeld ek-nabt"')).join('');
  return `<div class="ek-frage ek-nabtbox"><div class="ek-nabtkopf"><p>${esc(name ? t('einkauf.abtWelche', { name }) : t('einkauf.abtWelcheKurz'))}</p>
    <button type="button" class="sek klein" data-ek="nAbtAus" aria-label="${esc(t('einkauf.abtNichtWaehlen'))}" title="${esc(t('einkauf.abtNichtWaehlen'))}">✕</button></div>${sel}
    ${va.length ? `<label class="schalter ek-klein"><input type="checkbox" id="ekNAbtDazu"${dz.abtDazu ? ' checked' : ''}> ${esc(t('einkauf.abtBleibt'))}</label>` : ''}</div>`;
}
const neuDialogAbt = () => { const e = $('#ekNAbt'); if (e && dz?.art === 'neu') e.innerHTML = abtBereichHtml(); };

// Dialog „Neuer Eintrag“ für eine Gruppe oder Abteilung: Vorschläge wie oben, mehrere Einträge nacheinander möglich
function neuDialog(block, abt, wo) {
  dz = { art: 'neu', wo: wo || 'unten', block: block || null, abt: abt || '', text: '', frage: null, neu: [], info: [], rueck: [], hinweis: '', vorrat: '', abtAn: false, abtWerte: [], ugOffen: false };
  dialog(`<div id="ekNKopf">${neuKopfHtml()}</div>
    <form id="ekNForm" autocomplete="off"><div class="ek-pruefq"><input type="checkbox" id="ekNPruefen" aria-label="${esc(t('einkauf.pruefenFeld'))}"><button type="button" class="ek-fragezeichen" data-ek="nPruefHilfe" aria-label="${esc(t('einkauf.pruefenHilfe'))}" aria-expanded="false">?</button></div><p class="leise ek-pruefhinweis" id="ekNPruefHinweis" hidden>${esc(t('einkauf.pruefenFeld'))}</p><div class="reihe ek-ntext"><input id="ekNText" type="text" placeholder="${esc(t('einkauf.platzhalter'))}" enterkeyhint="next" autocapitalize="sentences" autocomplete="off" aria-label="${esc(t('einkauf.platzhalter'))}">${einfach(aktuelleListe()) ? '' : `<button type="button" class="sek ek-artikelbtn" data-ek="nArtikel" aria-label="${esc(t('einkauf.artikelBtn'))}" title="${esc(t('einkauf.artikelBtn'))}">＋</button>`}</div>
    <div class="reihe ek-nzusatz"><input id="ekNMenge" placeholder="${esc(t('einkauf.menge'))}" aria-label="${esc(t('einkauf.menge'))}" autocomplete="off" enterkeyhint="next"><input id="ekNNotiz" placeholder="${esc(t('einkauf.notiz'))}" aria-label="${esc(t('einkauf.notiz'))}" autocomplete="off" enterkeyhint="done"></div><button type="submit" hidden></button></form>
    <div id="ekNNeu" class="leise" aria-live="polite"></div>
    <div id="ekNVorschlaege"></div>
    <div id="ekNAbt"></div>
    <div class="knoepfe"><button type="button" class="prim" data-ek="nHinzufuegen">＋ ${esc(t('einkauf.hinzufuegen'))}</button>
    <button type="button" class="sek ek-nzu" id="ekNZu" data-ek="schliessen">${esc(t('einkauf.fertig'))}</button></div>`);
  setTimeout(() => $('#ekNText')?.focus(), 50);
}
const neuDialogVorschlaege = () => { const e = $('#ekNVorschlaege'); if (e && dz?.art === 'neu') e.innerHTML = vorschlagHtml(dz.text, dz.frage, 'n'); };

// Auffällige Bestätigung im Dialog: Haken, Name, Menge und Abteilung des zuletzt hinzugefügten Eintrags (blinkt kurz auf), dazu „↺ Rückgängig“
const hinzuHtml = i => `<div class="ek-hinzu" aria-label="${esc(t('einkauf.hinzugefuegt'))}"><span class="ek-haken" aria-hidden="true">✓</span><span class="ek-hinzutext"><b>${esc(i.name)}</b>${i.menge ? ` <span class="ek-menge">${esc(i.menge)}</span>` : ''}${i.abt ? `<small>${esc(i.abt)}</small>` : ''}</span><button type="button" class="ek-nlink" data-ek="nRueck">↺ ${esc(t('einkauf.rueckgaengig'))}</button></div>`;
// Zeile über den Vorschlägen: was schon hinzugefügt wurde oder ein Hinweis
function neuInfo() {
  const e = $('#ekNNeu');
  if (!e || dz?.art !== 'neu') return;
  e.innerHTML = (dz.hinweis ? esc(dz.hinweis)
    : dz.info.length ? hinzuHtml(dz.info.at(-1)) + (dz.info.length > 1 ? `<span class="ek-davor">${esc(t('einkauf.davor'))}: ${esc(dz.neu.slice(0, -1).join(', '))}</span>` : '') : '')
    + (dz.vorrat ? `<span class="ek-imvorrat">${esc(dz.vorrat)}</span>` : '');
}
// Schließen-Knopf: „Fertig“, solange nichts Ungespeichertes im Dialog steht; sobald etwas eingegeben ist, „Cancel“ (verwirft nur das Eingegebene)
function neuZuKnopf() {
  const k = $('#ekNZu');
  if (!k || dz?.art !== 'neu') return;
  const offen = !!(($('#ekNText')?.value ?? '').trim() || ($('#ekNMenge')?.value ?? '').trim() || ($('#ekNNotiz')?.value ?? '').trim() || $('#ekNPruefen')?.checked || dz.abtAn);
  const text = t(offen ? 'einkauf.cancel' : 'einkauf.fertig');
  if (k.textContent !== text) k.textContent = text;
}
// Den zuletzt im Dialog hinzugefügten Eintrag wieder zurücknehmen (mehrfach möglich); ein dabei neu entstandener Vorgaben-Eintrag verschwindet mit
function neuRueckgaengig() {
  if (dz?.art !== 'neu') return;
  const u = dz.rueck.pop();
  if (!u) return;
  const liste = aktuelleListe();
  const i = liste.eintraege.findIndex(e => e.id === u.id);
  if (i >= 0) liste.eintraege.splice(i, 1);
  if (u.snap == null) delete Z.katalog[u.k]; else Z.katalog[u.k] = JSON.parse(u.snap); // Vorgabe auf den Stand vor dem Hinzufügen zurück
  dz.neu.pop(); dz.info.pop(); dz.hinweis = ''; dz.vorrat = '';
  speichere(); neuListe(); neuInfo(); neuDialogVorschlaege();
  $('#ekNText')?.focus();
}

// Neue Untergruppe aus dem Dialog: legt sie unter der aktuellen Gruppe an (ohne Gruppe: oberste Ebene) und macht sie zum Einfügeort
function neuUntergruppeAnlegen() {
  if (dz?.art !== 'neu') return;
  const liste = aktuelleListe(), name = ($('#ekNUGName')?.value ?? '').trim();
  if (!name) { $('#ekNUGName')?.focus(); return; }
  const b = E.neuerBlock(liste, name, dz.block || null);
  if (!b) return;
  for (const k of E.blockKette(liste, b.id)) ui.zu.delete(k.id);
  dz.block = b.id; dz.ugOffen = false;
  speichere(); neuListe(); neuKopf(); neuDialogVorschlaege();
  $('#ekNText')?.focus();
}

function neuDialogAdd(text, abtWahl = '') {
  if (dz?.art !== 'neu') return;
  const feld = $('#ekNText');
  // Gewählte Abteilungen: die erste gilt für den Eintrag, weitere werden nur in der Vorgabe gemerkt (ein Eintrag auf der Liste)
  const abts = dz.abtAn && !abtWahl ? dz.abtWerte.filter(Boolean) : [];
  const kk = E.katalogSchluessel(Z.katalog, E.parseMenge(text).name), snap = Z.katalog[kk] ? JSON.stringify(Z.katalog[kk]) : null; // für „Rückgängig“
  // Für ein bekanntes Produkt eine andere Abteilung gewählt: es zieht um, außer die bisherige soll bleiben
  if (abts.length && !einfach(aktuelleListe()) && Z.katalog[kk] && !$('#ekNAbtDazu')?.checked) { E.setzeAbteilung(Z, Z.katalog[kk].name, abts[0]); speichere(); neuListe(); }
  const r = legeAn(text, dz.block, abtWahl || abts[0] || dz.abt, { menge: $('#ekNMenge').value.trim(), notiz: $('#ekNNotiz').value.trim(), pruefen: $('#ekNPruefen').checked, weitere: abts });
  dz.frage = null;
  dz.vorrat = r.art === 'neu' ? vorratText(r.eintrag.name) : '';
  if (r.art === 'schon') { dz.hinweis = t('einkauf.schonDa', { name: r.eintrag.name }); }
  else if (r.art === 'neu') {
    dz.neu.push(r.eintrag.name); dz.info.push(hinzuInfo(r.eintrag)); dz.rueck.push({ id: r.eintrag.id, k: kk, snap }); dz.hinweis = '';
    feld.value = ''; dz.text = ''; $('#ekNMenge').value = ''; $('#ekNNotiz').value = ''; $('#ekNPruefen').checked = false;
    dz.abtAn = false; dz.abtWerte = []; dz.abtDazu = false;
  }
  neuInfo(); neuZuKnopf(); neuDialogVorschlaege(); neuDialogAbt(); feld.focus();
}

// „＋“ neben dem Namensfeld: den Artikel mit allen Eigenschaften anlegen (neu) oder ändern (bekannt, z. B. weitere Abteilung dazu)
function neuArtikelDialog() {
  if (dz?.art !== 'neu') return;
  const text = $('#ekNText').value, menge = $('#ekNMenge').value.trim(), p = E.parseMenge(text), name = p.name.trim();
  const k = name ? E.katalogSchluessel(Z.katalog, name) : null;
  const felder = { text, menge: $('#ekNMenge').value, notiz: $('#ekNNotiz').value, pruefen: $('#ekNPruefen').checked };
  vorgabeDialog(k && Z.katalog[k] ? k : null, { ausNeu: { ...dz, felder }, name, menge: menge || p.menge });
}
// Zurück in den Dialog „Neuer Eintrag“ (alles wie vorher); mit `neu` wird der gerade gespeicherte Artikel gleich hinzugefügt
function neuDialogZurueck(alt, neu = null) {
  neuDialog(alt.block, alt.abt, alt.wo);
  Object.assign(dz, { neu: alt.neu, info: alt.info, rueck: alt.rueck });
  const f = alt.felder;
  $('#ekNText').value = f.text; $('#ekNMenge').value = f.menge; $('#ekNNotiz').value = f.notiz; $('#ekNPruefen').checked = f.pruefen; dz.text = f.text;
  if (neu) neuDialogAdd([E.parseMenge(f.text).menge, neu.name].filter(Boolean).join(' ') || neu.name, neu.abt || '');
  else { neuInfo(); neuZuKnopf(); neuDialogVorschlaege(); $('#ekNText')?.focus(); }
}

// Hinzufügen im Dialog: bei knapp daneben getipptem Namen erst nachfragen („Meintest du Käse?“), nie stillschweigend zusammenlegen
// (nicht, wenn die Abteilungs-Auswahl offen ist: dann hat Dieter den neuen Namen ausdrücklich gewählt)
function neuDialogAbschicken() {
  if (dz?.art !== 'neu') return;
  const text = $('#ekNText').value;
  const p = E.parseMenge(text);
  if (!E.normalform(p.name)) { $('#ekNText').focus(); return; }
  if (!dz.abtAn && !einfach(aktuelleListe()) && !Z.katalog[E.katalogSchluessel(Z.katalog, p.name)]) {
    const a = E.aehnlich(Z.katalog, p.name);
    if (a) { dz.frage = { text, name: p.name.trim(), vorschlag: a }; neuDialogVorschlaege(); return; }
  }
  neuDialogAdd(text);
}

function liesDatei(datei) {
  const leser = new FileReader();
  leser.onload = () => {
    try {
      const d = JSON.parse(leser.result);
      let msg = [];
      const katalog = Array.isArray(d) ? d : d.katalog;
      if (katalog) { const r = E.importiereKatalog(Z, katalog); msg.push(t('einkauf.importKatalog', r)); }
      if (d.laeden) for (const n of d.laeden) if (!Z.laeden.some(l => E.normalform(l.name) === E.normalform(n))) Z.laeden.push({ id: 'l' + Date.now().toString(36) + Z.laeden.length, name: n, reihenfolge: E.abtSuper(Z) });
      if (d.listen) { const r = E.importiereListen(Z, d); msg.push(t('einkauf.importListen', r)); }
      speichere(); H.neuZeichnen();
      H.meldung(t('einkauf.dateiEinspielen'), `<p>${esc(msg.join(' ') || t('einkauf.importNichts'))}</p>`);
    } catch { H.meldung(t('einkauf.dateiEinspielen'), `<p>${esc(t('einkauf.importFehler'))}</p>`); }
  };
  leser.readAsText(datei, 'utf-8');
}

// Eintrag nach dem Abhaken noch kurz (mit grünem Haken) anzeigen, dann verschwindet er
function haltenStarten(id) {
  E.halten.add(id);
  clearTimeout(ui.nachklang.get(id));
  ui.nachklang.set(id, setTimeout(() => { ui.nachklang.delete(id); E.halten.delete(id); neuListe(); }, HAKEN_SEKUNDEN * 1000));
}

function klick(ev) {
  const k = ev.target.closest('[data-ek]');
  if (!k || !Z) return false;
  const d = k.dataset;
  if (ui.keinKlick && d.ek === 'liste') return true;
  const liste = aktuelleListe();
  switch (d.ek) {
    case 'notizFilter': {
      const modus = ui.notiz.get(d.wert)?.modus;
      if (modus === 'nur') ui.notiz.delete(d.wert); else ui.notiz.set(d.wert, { name: d.name, modus: modus ? 'nur' : 'ohne' });
      neuListe(); break;
    }
    case 'liste': Z.aktiv = d.id; ui.text = ''; ui.suche = ''; ui.notiz.clear(); ui.block = null; ui.frage = null; alles(); window.scrollTo(0, 0); break;
    case 'neueListe': listeDialog(null); break;
    case 'listeBearb': listeDialog(liste); break;
    case 'farbeWahl': dz.farbe = d.wert; for (const b of dlgEl().querySelectorAll('[data-ek="farbeWahl"]')) b.setAttribute('aria-pressed', String(b.dataset.wert === d.wert)); break;
    case 'schemaWahl': dz.schema = d.wert; for (const b of dlgEl().querySelectorAll('[data-ek="schemaWahl"]')) b.setAttribute('aria-pressed', String(b.dataset.wert === d.wert)); break;
    case 'listeSpeichern': {
      const name = $('#ekLName').value.trim();
      if (!name) { $('#ekLName').focus(); break; }
      const privat = $('#ekLPrivat').checked;
      if (dz.id) { const l = E.findeListe(Z, dz.id); Object.assign(l, { name, farbe: dz.farbe, schema: dz.schema, privat, besitzer: privat ? (l.privat && l.besitzer ? l.besitzer : Z.ich ?? '') : '' }); }
      else { const l = E.neueListe(Z, { name, farbe: dz.farbe, schema: dz.schema, privat }); Z.aktiv = l.id; ui.block = null; ui.text = ''; ui.suche = ''; ui.notiz.clear(); }
      schliesse(); alles(); break;
    }
    case 'listeArchivieren': {
      const l = E.findeListe(Z, dz.id);
      schliesse();
      E.archiviere(l); if (Z.aktiv === l.id) Z.aktiv = E.aktiveListen(Z)[0]?.id ?? null; ui.block = null;
      alles(); toast(t('einkauf.archiviert', { name: l.name })); break;
    }
    case 'ansicht': liste.ansicht = d.wert; alles(); break;
    case 'gruppe': ui.block = d.id || null; neuGruppen(); break;
    case 'neueGruppe': gruppeDialog(null, eingabeOben() ? ui.block : null); break;
    case 'untergruppe': gruppeDialog(null, d.id); break;
    case 'blockMenue': gruppeDialog(d.id); break;
    case 'gruppeOben': case 'gruppeHoch': case 'gruppeRunter': { // Reihenfolge der Gruppen: sofort speichern, das Fenster bleibt offen
      if (E.verschiebeBlock(liste, dz.id, { gruppeOben: 'oben', gruppeHoch: 'hoch', gruppeRunter: 'runter' }[d.ek])) { speichere(); neuListe(); }
      const v = $('#ekGVerschieben'); if (v) v.innerHTML = verschiebeHtml(liste, dz.id);
      break;
    }
    case 'neuDialog': neuDialog(d.block, d.abt, d.wo); break;
    case 'nHinzufuegen': neuDialogAbschicken(); break;
    case 'nArtikel': neuArtikelDialog(); break;
    case 'vorgabeAbbruch': if (dz?.ausNeu) neuDialogZurueck(dz.ausNeu); else vorgabenDialog(); break;
    case 'nVorschlag': neuDialogAdd([E.parseMenge(dz.text).menge, d.name].filter(Boolean).join(' ') || d.name, d.abt); break;
    case 'nMeinteJa': { const f = dz.frage; neuDialogAdd([E.parseMenge(f.text).menge, f.vorschlag].filter(Boolean).join(' ') || f.vorschlag); break; }
    case 'nNeuAnlegen': { const f = dz.frage; neuDialogAdd(f.text); break; }
    case 'nAndereAbt': dz.frage = null; dz.abtAn = true; dz.abtWerte = []; neuDialogVorschlaege(); neuDialogAbt(); neuZuKnopf(); break;
    case 'nRueck': neuRueckgaengig(); break;
    case 'nPruefHilfe': { const h = $('#ekNPruefHinweis'); h.hidden = !h.hidden; $('[data-ek="nPruefHilfe"]').setAttribute('aria-expanded', String(!h.hidden)); break; }
    case 'nAbtAus': dz.abtAn = false; dz.abtWerte = []; neuDialogVorschlaege(); neuDialogAbt(); neuZuKnopf(); $('#ekNText')?.focus(); break;
    case 'nUGauf': dz.ugOffen = true; neuKopf(); $('#ekNUGName')?.focus(); break;
    case 'nUGnein': dz.ugOffen = false; neuKopf(); $('#ekNText')?.focus(); break;
    case 'nHoch': { const b = aktuelleListe().bloecke.find(x => x.id === dz.block); dz.block = b?.eltern ?? null; dz.ugOffen = false; neuKopf(); neuDialogVorschlaege(); $('#ekNText')?.focus(); break; }
    case 'gruppeSpeichern': {
      const name = $('#ekGName').value.trim();
      if (!name) { $('#ekGName').focus(); break; }
      const notiz = $('#ekGNotiz').value.trim();
      if (dz.id) { const b = liste.bloecke.find(x => x.id === dz.id); if (b) { b.name = name; if (notiz) b.notiz = notiz; else delete b.notiz; } }
      else { const b = E.neuerBlock(liste, name, $('#ekGEltern').value || null); if (notiz) b.notiz = notiz; if (eingabeOben()) ui.block = b.id; ui.zu.delete(b.id); }
      schliesse(); speichere(); neuGruppen(); neuListe(); break;
    }
    case 'gruppeArchivieren': {
      const b = liste.bloecke.find(x => x.id === dz.id);
      schliesse(); E.archiviere(liste, dz.id); if (ui.block === dz.id || !E.blockSichtbar(liste, ui.block)) ui.block = null;
      speichere(); neuGruppen(); neuListe(); toast(t('einkauf.archiviert', { name: b.name })); break;
    }
    case 'falten': if (ui.zu.has(d.id)) ui.zu.delete(d.id); else ui.zu.add(d.id); neuListe(); break;
    case 'zuletzt': ui.zeigeZuletzt = !ui.zeigeZuletzt; neuListe(); break;
    case 'haken': {
      if (E.halten.has(d.id)) { // noch sichtbar mit Haken: Klick nimmt ihn wieder zurück
        clearTimeout(ui.nachklang.get(d.id)); ui.nachklang.delete(d.id); E.halten.delete(d.id);
        E.rueckgaengig(liste, d.id); speichere(); neuListe();
        break;
      }
      const e = E.abhaken(liste, d.id);
      if (!e) break;
      if (vorratTreffer(e.name).length) e.rotieren = true; else delete e.rotieren; // gehört in den Vorrat: bleibt, bis dort rotiert
      haltenStarten(e.id); // gespeichert ist er schon erledigt; angezeigt bleibt er noch ein paar Sekunden mit grünem Haken
      speichere(); neuListe();
      break;
    }
    case 'rotFalten': localStorage.setItem(ROT_KEY, localStorage.getItem(ROT_KEY) === '1' ? '' : '1'); neuListe(); break;
    case 'rotZurueck': { // doch noch nicht gekauft: wieder auf die Einkaufsliste
      const e = liste.eintraege.find(x => x.id === d.id), lid = liste.id;
      if (!e) break;
      const wann = e.erledigt, name = e.name;
      E.rueckgaengig(liste, d.id); speichere(); neuListe();
      toast(t('einkauf.rotWiederDrauf', { name }), t('einkauf.rueckgaengig'), () => {
        const x = findeEintrag(lid, d.id);
        if (!x || x.erledigt) return;
        x.erledigt = wann; x.rotieren = true; speichere(); neuListe();
      });
      break;
    }
    case 'rotHolen': ui.rotiert.find(r => r.id === d.id)?.zurueck(); break;
    case 'rotiert': {
      const e = liste.eintraege.find(x => x.id === d.id), lid = liste.id;
      if (e) rotierDialog(e.name, e.menge, vorrat => rotErledigt(lid, e.id, vorrat));
      break;
    }
    case 'zurueck': { const e = E.rueckgaengig(liste, d.id); if (e) delete e.pruefen; speichere(); neuListe(); if (e) vorratToast(e.name); break; } // neu gebraucht: nichts mehr zu prüfen
    case 'pruefenNoetig': { const e = liste.eintraege.find(x => x.id === d.id); if (e) delete e.pruefen; speichere(); neuListe(); break; }
    case 'pruefenGenug': { // wie Abhaken; die Markierung bleibt am erledigten Eintrag, damit ein zweiter Tipp auf den Haken alles zurückholt
      const e = E.abhaken(liste, d.id);
      if (e) { delete e.rotieren; haltenStarten(e.id); } // nicht gekauft: nichts einzuräumen
      speichere(); neuListe(); break;
    }
    case 'toastAktion': { const el = $('#ekToast'), aktion = el._aktion; el.hidden = true; aktion?.(); break; } // erst schließen: die Aktion kann den Hinweis gleich wieder zeigen (nächster Eintrag zum Zurückholen)
    case 'bearbeiten': eintragDialog(d.id); break;
    case 'eintragSpeichern': {
      const e = liste.eintraege.find(x => x.id === dz.id);
      const name = $('#ekEName').value.trim();
      if (!e || !name) break;
      let gruppe = $('#ekEGruppe').value || null;
      if (gruppe === '__neu') { // neue Gruppe gleich hier anlegen
        const gn = $('#ekENeuGruppe').value.trim();
        if (!gn) { $('#ekENeuGruppe').focus(); break; }
        gruppe = E.neuerBlock(liste, gn, null).id; neuGruppen();
      }
      const wahl = $('#ekEAbt')?.value; // in einfachen Listen gibt es keine Abteilung
      const alt = e.name;
      const gross = name.charAt(0).toLocaleUpperCase('de') + name.slice(1);
      let alterName = null; // nach dem Umbenennen: diesen Namen zum Entfernen anbieten
      if (E.normalform(name) === E.normalform(alt)) { // nur die Schreibweise geändert (Groß-/Kleinschreibung, Leerzeichen)
        if (einfach(liste)) e.name = gross; else E.setzeSchreibweise(Z, name);
      } else if (einfach(liste)) e.name = gross;
      else {
        const altKey = E.katalogSchluessel(Z.katalog, alt), altVorgabe = Z.katalog[altKey], altAbt = E.abtDesEintrags(Z, e);
        const gabEs = !!Z.katalog[E.katalogSchluessel(Z.katalog, name)];
        const kat = E.katalogEintrag(Z, name);
        e.name = kat.name;
        if (!gabEs) { // meist ein berichtigter Tippfehler: Abteilung und Menge mitnehmen
          if (altAbt) { kat.abt = altAbt; delete kat.neu; }
          if (altVorgabe?.menge && !kat.menge) kat.menge = altVorgabe.menge;
        }
        if (wahl === dz.abtAlt) delete e.abt;
        if (altVorgabe && altVorgabe !== kat && E.vergleich(altVorgabe.name) === E.vergleich(alt) && (altVorgabe.n ?? 0) <= 1 && !nochOffen(alt)) alterName = altKey;
      }
      e.menge = $('#ekEMenge').value.trim(); e.notiz = $('#ekENotiz').value.trim(); e.block = gruppe;
      if ($('#ekEPruefen').checked) e.pruefen = true; else delete e.pruefen;
      if (wahl !== undefined && wahl !== dz.abtAlt) {
        const kat = Z.katalog[E.katalogSchluessel(Z.katalog, e.name)];
        if (!wahl) delete e.abt;
        else if (kat?.abt && ($('#ekEAbtDazu')?.checked || kat.weitere?.includes(wahl))) E.setzeEintragAbt(Z, e, wahl); // nur dieser Eintrag, die bisherige Abteilung bleibt
        else { E.setzeAbteilung(Z, e.name, wahl); delete e.abt; } // das Produkt zieht um
      }
      schliesse(); speichere(); neuListe();
      if (alterName) fragAltenNamen(alterName, e.name);
      break;
    }
    case 'eintragAbhaken': {
      const e = E.abhaken(liste, dz.id);
      if (e) haltenStarten(e.id);
      schliesse(); speichere(); neuListe();
      break;
    }
    case 'abt': abtDialog(d.id); break;
    case 'abtFeld': abtFeldKlick(k); break;
    case 'griffAbt': if (!ui.griffGezogen) griffAbtDialog(d.id); break;
    case 'vorschlag': ui.frage = null; fuegeEin([E.parseMenge(ui.text).menge, d.name].filter(Boolean).join(' ') || d.name, ui.block, d.abt || null); break;
    case 'meinteJa': { const f = ui.frage; ui.frage = null; fuegeEin([E.parseMenge(f.text).menge, f.vorschlag].filter(Boolean).join(' ') || f.vorschlag); break; }
    case 'neuAnlegen': { const f = ui.frage; ui.frage = null; fuegeEin(f.text); break; }
    case 'andereAbt': ui.frage = { abtWahl: true, name: d.name, text: ui.text }; neuVorschlag(); break;
    case 'abtWahlNein': ui.frage = null; neuVorschlag(); break;
    case 'abtWahlOk': {
      const f = ui.frage, a = $('#ekAbtWahl')?.value || null, dazu = !!$('#ekAbtDazu')?.checked;
      ui.frage = null;
      const bekannt = Z.katalog[E.katalogSchluessel(Z.katalog, E.parseMenge(f.text).name)];
      if (a && bekannt) { // bekanntes Produkt: es zieht um, außer die bisherige Abteilung soll bleiben
        if (dazu) E.merkeWeitereAbt(Z, bekannt.name, [a]); else E.setzeAbteilung(Z, bekannt.name, a);
        speichere();
      }
      fuegeEin(f.text, ui.block, a); break;
    }
    case 'ladenReihe': ladenDialog(false); break;
    case 'ladenHoch': case 'ladenRunter': {
      const i = +d.i, j = d.ek === 'ladenHoch' ? i - 1 : i + 1;
      [dz.reihe[i], dz.reihe[j]] = [dz.reihe[j], dz.reihe[i]];
      $('#ekReihe').innerHTML = dz.zeichneReihe(); break;
    }
    case 'ladenSpeichern': {
      const name = $('#ekLadenName').value.trim();
      if (!name) { $('#ekLadenName').focus(); break; }
      if (dz.neu) { const l = { id: 'l' + Date.now().toString(36), name, reihenfolge: dz.reihe }; Z.laeden.push(l); Z.laden = l.id; }
      else { const l = Z.laeden.find(x => x.id === dz.id); l.name = name; l.reihenfolge = dz.reihe; }
      schliesse(); alles(); break;
    }
    case 'ladenLoeschen': {
      Z.laeden = Z.laeden.filter(l => l.id !== dz.id); Z.laden = Z.laeden[0].id;
      schliesse(); alles(); break;
    }
    case 'mehr': mehrDialog(); break;
    case 'archivZeigen': archivDialog(); break;
    case 'wiederher': E.stelleWiederHer(Z, d.liste, d.block || null); speichere(); archivDialog(); H.neuZeichnen(); break;
    case 'endgueltig': {
      const lid = d.liste, bid = d.block || null;
      H.bestaetige(t('einkauf.endgueltigTitel'), `<p>${esc(t('einkauf.endgueltigText'))}</p>`, t('einkauf.endgueltigLoeschen'), true).then(ja => {
        if (ja) { E.loescheEndgueltig(Z, lid, bid); speichere(); H.neuZeichnen(); }
      });
      break;
    }
    case 'textEinfuegen': textDialog(); break;
    case 'textSpeichern': {
      const eintraege = E.parseEingerueckt($('#ekTextFeld').value);
      const r = E.importiereListen(Z, { listen: [{ name: liste.name, eintraege }] });
      schliesse(); alles(); toast(t('einkauf.eingefuegt', { n: r.eintraege })); break;
    }
    case 'vorgabenEditor': vorgabenDialog(); break;
    case 'abtVerwaltenMenue': abtVonMenue = true; abtVerwaltung(); break;
    case 'vorgabeWahl': vorgabeDialog(d.key); break;
    case 'vorgabeNeu': vorgabeDialog(null); break;
    case 'vorgabeWeitereWeg': { const v = Z.katalog[dz.key]; if (v) { v.weitere = (v.weitere ?? []).filter(a => a !== d.abt); speichere(); vorgabeDialog(dz.key); } break; }
    case 'abtVerwalten': if (dz?.art === 'vorgaben') abtVonMenue = false; abtVerwaltung(dz?.art === 'abtLoeschen' ? dz.liste : null); break;
    case 'abtNeu': {
      abtEingabenLesen();
      const name = $('#ekANeu').value.trim();
      if (!name) { $('#ekANeu').focus(); break; }
      const neu = { id: E.neueAbteilungId(), name, arten: [...dz.neuArten] };
      const liste = dz.liste; // neue Abteilung vor „Sonstiges“ einreihen
      liste.splice(Math.max(0, liste.findIndex(x => x.id === 'sonstiges')), 0, neu);
      abtVerwaltung(liste); break;
    }
    case 'abtArt': { // Ladenart einer Abteilung (oder der neuen) ein-/ausschalten; mindestens eine bleibt
      const a = d.id === '__neu' ? { arten: dz.neuArten } : dz.liste.find(x => x.id === d.id);
      if (!a) break;
      const arten = d.id === '__neu' ? dz.neuArten : (a.arten = [...artenVon(a)]);
      const i = arten.indexOf(d.art);
      if (i >= 0) { if (arten.length > 1) arten.splice(i, 1); } else arten.push(d.art);
      for (const b of dlgEl().querySelectorAll(`[data-ek="abtArt"][data-id="${CSS.escape(d.id)}"]`)) b.setAttribute('aria-pressed', String(arten.includes(b.dataset.art)));
      break;
    }
    case 'abtSpeichern': { abtEingabenLesen(); E.setzeAbteilungenListe(Z, dz.liste); speichere(); neuListe(); if (abtVonMenue) schliesse(); else vorgabenDialog(); break; }
    case 'abtLoeschenFrage': abtEingabenLesen(); abtLoeschenDialog(d.id); break;
    case 'abtLoeschenJa': {
      const { id, liste } = dz, ziel = $('#ekAZiel').value;
      const modus = dlgEl().querySelector('input[name="ekAModus"]:checked')?.value ?? 'keine';
      E.setzeAbteilungenListe(Z, liste); // erst die Namen, dann löschen (die Liste enthält auch noch nicht gespeicherte neue Abteilungen)
      E.loescheAbteilungMit(Z, id, modus, ziel);
      speichere(); neuListe(); abtVerwaltung();
      break;
    }
    case 'vorgabeSpeichern': {
      const auch = ($('#ekVAuch')?.value ?? '').split(/[\n;]/).map(s => s.trim()).filter(Boolean);
      const werte = { name: $('#ekVName').value, abt: $('#ekVAbt').value, menge: $('#ekVMenge').value, auch };
      if (!E.normalform(werte.name)) { $('#ekVName').focus(); break; }
      const konflikt = E.namenKonflikt(Z, dz.key, auch);
      if (konflikt) { $('#ekVFehler').textContent = t('einkauf.vorgabeNameVergeben', konflikt); break; }
      const altName = dz.key ? Z.katalog[dz.key]?.name : null;
      const r = dz.key ? E.aendereVorgabe(Z, dz.key, werte) : E.neueVorgabe(Z, werte.name, werte.abt, werte.menge, auch);
      if (r.art === 'vorhanden') { $('#ekVFehler').textContent = t('einkauf.vorgabeSchonDa', { name: r.name }); break; }
      const nk = Z.katalog[r.key], ausNeu = dz.ausNeu, hatteKey = !!dz.key, weitereAbt = $('#ekVWeitere')?.value ?? '';
      if (nk) { // weitere Abteilung dazu; die Hauptabteilung steht nie in „weitere“
        const w = $('#ekVWeitere')?.value;
        nk.weitere = [...new Set([...(nk.weitere ?? []), ...(w ? [w] : [])])].filter(a => a !== nk.abt);
        if (!nk.weitere.length) delete nk.weitere;
      }
      if (altName && !einkaufTest() && Z.katalog[r.key].name !== altName) vorratUmbenennen(dz.key, altName, r.key, Z.katalog[r.key].name);
      speichere(); neuListe();
      if (ausNeu) neuDialogZurueck(ausNeu, { name: Z.katalog[r.key].name, abt: (hatteKey && weitereAbt) || werte.abt }); // bekannter Artikel mit neuer Abteilung: der Eintrag landet dort
      else vorgabenDialog();
      break;
    }
    case 'vorgabeLoeschen': {
      const key = dz.key, v = Z.katalog[key];
      if (!v) break;
      H.bestaetige(t('einkauf.vorgabeLoeschenTitel'), `<p>${esc(t('einkauf.vorgabeLoeschenText', { name: v.name }))}</p>`, t('einkauf.vorgabeLoeschen'), true).then(ja => {
        if (ja) { E.loescheVorgabe(Z, key); speichere(); neuListe(); vorgabenDialog(); }
      });
      break;
    }
    case 'vorgabenExport': {
      const blob = new Blob([JSON.stringify({ katalog: E.katalogListe(Z) }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cave-vorgabenliste.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000); break;
    }
    case 'dateiWaehlen': { const f = $('#ekDatei'); f.onchange = () => { if (f.files[0]) { schliesse(); liesDatei(f.files[0]); } }; f.click(); break; }
    case 'zuruecksetzen':
      if (S.modus === 'cloud') break; // die gemeinsamen Listen darf niemand im Ganzen verwerfen
      H.bestaetige(t('einkauf.zuruecksetzen'), `<p>${esc(t('einkauf.zuruecksetzenText'))}</p>`, t('einkauf.zuruecksetzen'), true).then(ja => {
        if (ja) { Z = echt.modus === 'cloud' ? startCloud(S.ich) : startZustand(); ui.text = ''; ui.block = null; ui.frage = null; alles(); }
      });
      break;
    case 'ersteUebernehmen': {
      const { alt, frisch } = dz;
      schliesse();
      localStorage.setItem(ALT_ERLEDIGT, '1');
      if (!S.leer() || Z?.listen.length) break;
      Z = alt; Z.ich = S.ich;
      for (const l of Z.listen) if (l.privat) l.besitzer = S.ich;
      alles(); break;
    }
    case 'ersteNeu': { const { frisch } = dz; schliesse(); localStorage.setItem(ALT_ERLEDIGT, '1'); frisch(); break; }
    case 'schliessen': schliesse(); break;
    default: return false;
  }
  return true;
}

// ---------- Testmodus ----------

const testAufraeumen = () => { ui.rotiert = []; ui.text = ''; ui.suche = ''; ui.notiz.clear(); ui.block = null; ui.frage = null; ui.nachklang.forEach(clearTimeout); ui.nachklang.clear(); E.halten.clear(); };
// Alte Meldung („Rückgängig“) gehört zum bisherigen Datenbestand
const testWechsel = () => { testAufraeumen(); document.querySelector('#ekToast')?.remove(); };
function testEin() {
  if (einkaufTest()) return;
  S = testFortsetzen(echt.ich) ?? testStarten(echt.daten(), echt.ich); Z = S.daten();
  testWechsel();
}
function testAus() {
  if (!einkaufTest()) return;
  S = echt; Z = S.daten();
  testWechsel();
}

// ---------- Erster Start in der gemeinsamen Datenbank ----------

// Liegt auf diesem Gerät noch eine Einkaufsliste aus dem Mockup (und wurde sie noch nicht behandelt)?
function alteListe() {
  try {
    if (localStorage.getItem(ALT_ERLEDIGT)) return null;
    const z = JSON.parse(localStorage.getItem(ALT_KEY));
    return z?.v === 1 && Array.isArray(z.listen) && z.katalog ? z : null;
  } catch { return null; }
}

// Ist die Datenbank noch leer (bestätigt vom Server), wird sie einmal gefüllt: mit der Mockup-Liste dieses Geräts (nach Rückfrage)
// oder mit der allgemeinen Vorgabenliste und einer leeren Liste.
function ersteBefuellung() {
  if (ui.erst || !S.bereit() || !S.leer()) return;
  ui.erst = true;
  const alt = alteListe();
  const frisch = () => { if (!S.leer() || Z?.listen.length) return; Z = startCloud(S.ich); alles(); }; // nie über schon Vorhandenes drüberbügeln
  if (!alt) { frisch(); return; }
  const n = alt.listen.reduce((a, l) => a + l.eintraege.length, 0);
  dz = { art: 'erst', alt, frisch };
  dialog(`<h2>${esc(t('einkauf.uebernehmenTitel'))}</h2><p>${esc(t('einkauf.uebernehmenText', { listen: alt.listen.length, eintraege: n, vorgaben: Object.keys(alt.katalog).length }))}</p>
    <div class="knoepfe"><button type="button" class="sek" data-ek="ersteNeu">${esc(t('einkauf.neuBeginnen'))}</button>
    <button type="button" class="prim" data-ek="ersteUebernehmen">${esc(t('einkauf.uebernehmen'))}</button></div>`);
}

// Neue Daten (eigene oder von den anderen): nur die Liste neu zeichnen, damit das Eingabefeld und seine Tastatur bleiben
function nachAenderung() {
  if (einkaufTest()) return; // Änderungen der anderen an den echten Listen gehen den Testmodus nichts an
  Z = S.daten();
  ersteBefuellung();
  if ($('#ekLaedt') || $('#ekEinstLaedt')) { if (Z) H.neuZeichnen(); return; }
  const liste = $('#ekListe');
  if (!liste || !Z) return;
  if (kopfSignatur() !== ui.kopfSig && !['ekText', 'ekSuche'].includes(document.activeElement?.id)) { H.neuZeichnen(); return; }
  const tabs = $('#tabs'); if (tabs && !tabs.hidden) tabs.innerHTML = einkaufTabs();
  neuListe(); neuVorschlag(); neuGruppen();
}

// ---------- Einträge ziehen (Maus und Finger) ----------

// Gezogen wird am Griff ⋮⋮ rechts in der Zeile. Ziele: Reiter (andere Liste), Gruppen-Chips, Gruppen-Köpfe und -Flächen,
// in der Gruppenansicht auch einzelne Zeilen (davor oder danach). In der Rundgang-Ansicht ist die Reihenfolge fest (nach Abteilung).
let zieh = null;

function ziehStart(ev) {
  const griff = ev.target.closest?.('.ek-griff, .ek-bgriff');
  if (!griff || !Z || zieh || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
  const gruppe = griff.classList.contains('ek-bgriff'); // ganze Gruppe statt eines Eintrags
  const zeil = griff.closest(gruppe ? '.ek-block' : 'li[data-eid]');
  const liste = aktuelleListe();
  const e = gruppe ? liste?.bloecke.find(x => x.id === griff.dataset.bgriff) : liste?.eintraege.find(x => x.id === griff.dataset.griff);
  if (!zeil || !e) return;
  ev.preventDefault();
  ui.griffGezogen = false;
  zieh = { gruppe, id: e.id, name: e.name, pointer: ev.pointerId, zeil, geist: null, ziel: null, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, lauf: 0 };
  window.addEventListener('pointermove', ziehBewegt);
  window.addEventListener('pointerup', ziehEnde);
  window.addEventListener('pointercancel', ziehAbbruch);
}

// Erst jetzt beginnt das Ziehen sichtbar. Ein bloßes Antippen darf nichts verschieben (sonst träfe es den Griff nicht mehr).
function ziehAktivieren() {
  const liste = aktuelleListe();
  const geist = document.createElement('div');
  geist.className = 'ek-geist';
  geist.textContent = zieh.name;
  document.body.appendChild(geist);
  zieh.geist = geist;
  ui.griffGezogen = true;
  zieh.zeil.classList.add('ek-zieht');
  if (!zieh.gruppe && ansichtVon(liste) === 'rundgang') zeigeLeereAbt(liste);
  ziehScroll();
}

// Beim Ziehen im Rundgang auch die gerade leeren Abteilungen als Ziel zeigen (nur solange gezogen wird, ohne die Liste neu zu zeichnen)
function zeigeLeereAbt(liste) {
  const karte = $('#ekListe .ek-alle') ?? $('#ekListe');
  if (!karte) return;
  const eigene = E.abtVonArt(Z, E.artVon(liste));
  const reihe = E.reihenfolgeFuer(Z, liste).filter(a => eigene.includes(a));
  if (!reihe.includes('sonstiges')) reihe.push('sonstiges');
  const da = new Map([...karte.querySelectorAll('.ek-abt[data-abt]')].map(el => [el.dataset.abt, el]));
  reihe.forEach((abt, i) => {
    if (da.has(abt)) return;
    const el = document.createElement('div');
    el.className = 'ek-abt ek-leerabt';
    el.dataset.abt = abt;
    el.innerHTML = `<h3>${esc(abtName(abt))} <span class="leise">${esc(t('einkauf.hierherZiehen'))}</span></h3>`;
    const spaeter = reihe.slice(i + 1).map(a => da.get(a)).find(Boolean);
    if (spaeter) spaeter.before(el); else karte.appendChild(el);
    da.set(abt, el);
  });
}

function zielAn(x, y) {
  const liste = aktuelleListe();
  const el = document.elementFromPoint(x, y);
  if (!el || !liste) return null;
  if (zieh.gruppe) return gruppenZielAn(liste, el, y);
  const tab = el.closest('[data-ek="liste"]');
  if (tab) return tab.dataset.id === liste.id ? null : { el: tab, liste: tab.dataset.id, block: null, vor: null };
  const chip = el.closest('[data-ek="gruppe"]');
  if (chip) return { el: chip, liste: liste.id, block: chip.dataset.id || null, vor: null };
  if (ansichtVon(liste) === 'rundgang') {
    const abt = el.closest('.ek-abt');
    const e = liste.eintraege.find(x => x.id === zieh.id);
    if (!abt || !e || (E.abtDesEintrags(Z, e) ?? 'sonstiges') === abt.dataset.abt) return null;
    return { el: abt, abt: abt.dataset.abt };
  }
  const zeil = el.closest('li[data-eid]');
  const block = el.closest('.ek-block')?.dataset.block ?? null;
  if (zeil) {
    if (zeil.dataset.eid === zieh.id) return null;
    const r = zeil.getBoundingClientRect();
    const oben = y < r.top + r.height / 2;
    const vor = oben ? zeil.dataset.eid : zeil.nextElementSibling?.dataset.eid ?? null;
    if (vor === zieh.id) return null; // landet genau da, wo er schon ist
    return { el: zeil, liste: liste.id, block, vor, klasse: oben ? 'ek-vor' : 'ek-nach' };
  }
  const flaeche = el.closest('.ek-block');
  if (flaeche) return { el: flaeche.querySelector('.ek-blockkopf') ?? flaeche, liste: liste.id, block, vor: null };
  return null;
}

// Ziel beim Ziehen einer Gruppe: eine Gruppe derselben Ebene, obere Hälfte = davor, untere = dahinter
function gruppenZielAn(liste, el, y) {
  const eltern = id => liste.bloecke.find(b => b.id === id)?.eltern ?? null;
  const gezogen = eltern(zieh.id);
  let ziel = el.closest('.ek-block');
  while (ziel && eltern(ziel.dataset.block) !== gezogen) ziel = ziel.parentElement.closest('.ek-block');
  if (!ziel || ziel.dataset.block === zieh.id) return null;
  const geschwister = liste.bloecke.filter(b => !b.archiviert && (b.eltern ?? null) === gezogen).map(b => b.id);
  const r = ziel.getBoundingClientRect(), oben = y < r.top + r.height / 2;
  const vor = oben ? ziel.dataset.block : geschwister[geschwister.indexOf(ziel.dataset.block) + 1] ?? null;
  if (vor === zieh.id || vor === (geschwister[geschwister.indexOf(zieh.id) + 1] ?? null)) return null; // bliebe, wo sie ist
  return { el: ziel, vor, klasse: oben ? 'ek-vor' : 'ek-nach' };
}

function verschiebeGruppe(id, name, vor) {
  const liste = aktuelleListe(), lid = liste.id;
  const reihe = liste.bloecke.map(b => b.id); // für „Zurück“
  if (!E.setzeBlockVor(liste, id, vor)) return;
  speichere(); neuListe();
  toast(t('einkauf.gruppeVerschoben', { name }), t('einkauf.zurueck'), () => {
    E.findeListe(Z, lid)?.bloecke.sort((a, b) => reihe.indexOf(a.id) - reihe.indexOf(b.id));
    speichere(); neuListe();
  });
}

function ziehAktualisiere() {
  if (!zieh) return;
  zieh.geist.style.transform = `translate(${zieh.x + 14}px, ${zieh.y - 18}px)`;
  const z = zielAn(zieh.x, zieh.y);
  for (const el of document.querySelectorAll('.ek-ziel, .ek-vor, .ek-nach')) el.classList.remove('ek-ziel', 'ek-vor', 'ek-nach');
  z?.el.classList.add(z.klasse ?? 'ek-ziel');
  zieh.ziel = z;
}

function ziehBewegt(ev) {
  if (!zieh || ev.pointerId !== zieh.pointer) return;
  zieh.x = ev.clientX; zieh.y = ev.clientY;
  if (!zieh.geist) {
    if (Math.hypot(zieh.x - zieh.x0, zieh.y - zieh.y0) < 8) return;
    ziehAktivieren();
  }
  ziehAktualisiere();
}

// Am oberen und unteren Rand weiterscrollen, solange gezogen wird
function ziehScroll() {
  if (!zieh) return;
  const rand = 90, schritt = 14;
  if (zieh.y < rand) window.scrollBy(0, -schritt);
  else if (zieh.y > innerHeight - rand) window.scrollBy(0, schritt);
  else { zieh.lauf = requestAnimationFrame(ziehScroll); return; }
  ziehAktualisiere();
  zieh.lauf = requestAnimationFrame(ziehScroll);
}

function ziehBeenden() {
  if (!zieh) return null;
  cancelAnimationFrame(zieh.lauf);
  window.removeEventListener('pointermove', ziehBewegt);
  window.removeEventListener('pointerup', ziehEnde);
  window.removeEventListener('pointercancel', ziehAbbruch);
  zieh.geist?.remove();
  for (const el of document.querySelectorAll('.ek-leerabt')) el.remove();
  for (const el of document.querySelectorAll('.ek-ziel, .ek-vor, .ek-nach, .ek-zieht')) el.classList.remove('ek-ziel', 'ek-vor', 'ek-nach', 'ek-zieht');
  const z = zieh; zieh = null;
  return z;
}

function ziehAbbruch(ev) { if (zieh && ev.pointerId === zieh.pointer) ziehBeenden(); }

function ziehEnde(ev) {
  if (!zieh || ev.pointerId !== zieh.pointer) return;
  const z = zieh.ziel ?? null;
  const { id, name, gruppe } = ziehBeenden();
  if (!z || !Z) return;
  if (gruppe) { verschiebeGruppe(id, name, z.vor); return; }
  if (z.abt) { wechsleAbteilung(id, name, z.abt); return; }
  verschiebe(id, name, z.liste, z.block, z.vor);
}

// Im Rundgang in eine andere Abteilung ziehen: gilt dauerhaft, die Vorgabenliste merkt es sich für alle Listen
function wechsleAbteilung(id, name, abt) {
  const liste = aktuelleListe();
  const e = liste?.eintraege.find(x => x.id === id);
  if (!e) return;
  const k = E.katalogSchluessel(Z.katalog, e.name), vorher = Z.katalog[k] ? JSON.stringify(Z.katalog[k]) : null, eigene = e.abt;
  delete e.abt; // das Ziehen gilt für das Produkt insgesamt (Vorgabenliste)
  E.setzeAbteilung(Z, e.name, abt);
  speichere(); neuListe();
  toast(t('einkauf.abtGeaendert', { name: e.name, abt: abtName(abt) }), t('einkauf.zurueck'), () => {
    if (vorher) Z.katalog[k] = JSON.parse(vorher); else E.setzeAbteilung(Z, e.name, null); if (eigene) e.abt = eigene; speichere(); neuListe();
  });
}

// Verschiebt einen Eintrag, speichert und bietet „Rückgängig“ an
function verschiebe(id, name, listeId, block, vor) {
  const alt = E.verschiebeEintrag(Z, id, listeId, block, vor);
  if (!alt) return;
  const ziel = E.findeListe(Z, listeId);
  const zielName = block && ziel?.bloecke.some(b => b.id === block) ? E.blockPfad(ziel, block).join(' › ') : (ziel?.name ?? '');
  speichere(); neuListe();
  toast(t('einkauf.verschoben', { name, ziel: zielName }), t('einkauf.zurueck'), () => {
    E.verschiebeEintrag(Z, id, alt.listeId, alt.block, alt.vorId);
    speichere(); neuListe();
  });
}

// ---------- Reiter verschieben ----------

// Einen Reiter anfassen und seitwärts ziehen: die Liste rückt an die neue Stelle (ein bloßes Antippen wählt sie weiter nur aus)
let tz = null;

function tabStart(ev) {
  const tab = ev.target.closest?.('#tabs [data-ek="liste"]');
  if (!tab || !Z || tz || zieh || (ev.pointerType === 'mouse' && ev.button !== 0) || E.aktiveListen(Z).length < 2) return;
  tz = { id: tab.dataset.id, tab, pointer: ev.pointerId, x0: ev.clientX, y0: ev.clientY, aktiv: false, ziel: null };
  window.addEventListener('pointermove', tabBewegt);
  window.addEventListener('pointerup', tabEnde);
  window.addEventListener('pointercancel', tabEnde);
}

function tabBewegt(ev) {
  if (!tz || ev.pointerId !== tz.pointer) return;
  tz.x = ev.clientX; tz.y = ev.clientY;
  if (!tz.aktiv) {
    if (Math.hypot(ev.clientX - tz.x0, ev.clientY - tz.y0) < 8) return;
    tz.aktiv = true; tz.tab.classList.add('ek-zieht');
    tabScroll();
  }
  tabMarkiere();
}

function tabMarkiere() {
  for (const el of document.querySelectorAll('#tabs .ek-vor, #tabs .ek-nach')) el.classList.remove('ek-vor', 'ek-nach');
  tz.ziel = null;
  const el = document.elementFromPoint(tz.x, tz.y)?.closest('#tabs [data-ek="liste"]');
  if (!el || el === tz.tab) return;
  const r = el.getBoundingClientRect();
  const links = tz.x < r.left + r.width / 2;
  const naechster = el.nextElementSibling;
  const vor = links ? el.dataset.id : naechster?.dataset.ek === 'liste' ? naechster.dataset.id : null;
  if (vor === tz.id) return; // bliebe an derselben Stelle
  tz.ziel = { vor };
  el.classList.add(links ? 'ek-vor' : 'ek-nach');
}

// Am linken und rechten Rand der Reiterleiste weiterscrollen, solange gezogen wird
function tabScroll() {
  if (!tz?.aktiv) return;
  const leiste = $('#tabs'), r = leiste.getBoundingClientRect();
  const d = tz.x < r.left + 40 ? -10 : tz.x > r.right - 40 ? 10 : 0;
  if (d) { leiste.scrollLeft += d; tabMarkiere(); }
  tz.lauf = requestAnimationFrame(tabScroll);
}

function tabEnde(ev) {
  if (!tz || ev.pointerId !== tz.pointer) return;
  window.removeEventListener('pointermove', tabBewegt);
  window.removeEventListener('pointerup', tabEnde);
  window.removeEventListener('pointercancel', tabEnde);
  cancelAnimationFrame(tz.lauf);
  const { id, aktiv, ziel, tab } = tz; tz = null;
  tab.classList.remove('ek-zieht');
  for (const el of document.querySelectorAll('#tabs .ek-vor, #tabs .ek-nach')) el.classList.remove('ek-vor', 'ek-nach');
  if (!aktiv) return;
  ui.keinKlick = true; setTimeout(() => { ui.keinKlick = false; }, 80); // das Loslassen soll die Liste nicht auch noch auswählen
  if (ev.type === 'pointercancel' || !ziel || !Z) return;
  if (E.verschiebeListe(Z, id, ziel.vor)) alles();
}

// Für den Vorrat: einen Artikel mit Menge auf die Einkaufsliste setzen (Liste „Einkauf“, sonst die erste Supermarkt-Liste).
// Ergebnis: null (Daten laden noch oder keine passende Liste) | { liste, art: 'schon' } | { liste, art: 'neu', zurueck() }
export function aufEinkaufsliste(name, menge = '') {
  if (!Z) return null;
  const listen = E.aktiveListen(Z).filter(l => E.artVon(l) === 'supermarkt' && !einfach(l));
  const standard = alleFassungen('einkauf.start.einkauf').map(E.normalform); // „Einkauf“ bzw. „Groceries“
  const liste = listen.find(l => standard.includes(E.normalform(l.name))) ?? listen[0];
  if (!liste) return null;
  const k = E.katalogSchluessel(Z.katalog, E.parseMenge(name).name);
  const snap = Z.katalog[k] ? JSON.stringify(Z.katalog[k]) : null; // für „Rückgängig“
  const r = E.fuegeHinzu(Z, liste, name);
  if (r.art === 'schon') return { liste: liste.name, art: 'schon' };
  if (r.art !== 'neu') return null;
  if (menge) r.eintrag.menge = menge;
  if (neuWo().some(w => w !== 'unten')) E.anDenAnfang(liste, r.eintrag);
  speichere(); neuListe();
  return {
    liste: liste.name,
    art: 'neu',
    zurueck() {
      const i = liste.eintraege.findIndex(e => e.id === r.eintrag.id);
      if (i >= 0) liste.eintraege.splice(i, 1);
      if (snap == null) delete Z.katalog[k]; else Z.katalog[k] = JSON.parse(snap);
      speichere(); neuListe();
    },
  };
}

// Von app.js beim Start aufrufen: hängt die Ereignisse an
export function einkaufInit(helfer) {
  H = helfer;
  echt.beiAenderung(nachAenderung);
  document.addEventListener('click', ev => { if (klick(ev)) ev.stopPropagation(); }, true);
  document.addEventListener('submit', ev => {
    if (ev.target.id === 'ekForm') { ev.preventDefault(); abschicken(); }
    else if (ev.target.id === 'ekNForm') { ev.preventDefault(); neuDialogAbschicken(); }
    else if (ev.target.id === 'ekNUGForm') { ev.preventDefault(); neuUntergruppeAnlegen(); }
  });
  document.addEventListener('input', ev => {
    if (ev.target.id === 'ekSuche') { ui.suche = ev.target.value; neuListe(); return; }
    if (ev.target.id !== 'ekText') return;
    ui.text = ev.target.value; ui.frage = null;
    neuVorschlag(); neuListe();
  });
  window.visualViewport?.addEventListener('scroll', dlgLage);
  window.visualViewport?.addEventListener('resize', dlgLage);
  document.addEventListener('touchmove', dlgScrollSperre, { passive: false });
  for (const d of fensterAlle()) d.addEventListener('close', dlgLage);
  document.addEventListener('pointerdown', ziehStart);
  document.addEventListener('pointerdown', tabStart);
  document.addEventListener('contextmenu', ev => { if (ev.target.closest?.('.ek-griff, .ek-bgriff')) ev.preventDefault(); });
  document.addEventListener('input', ev => {
    if (dz?.art === 'neu' && ['ekNMenge', 'ekNNotiz', 'ekNPruefen'].includes(ev.target.id)) { neuZuKnopf(); return; }
    if (ev.target.id === 'ekNText' && dz?.art === 'neu') { dz.text = ev.target.value; dz.frage = null; dz.hinweis = ''; neuInfo(); neuDialogVorschlaege(); if (dz.abtAn) neuDialogAbt(); neuZuKnopf(); return; }
    if (ev.target.id === 'ekASuche' && dz?.art === 'abtVerw') { abtFiltern(ev.target.value); return; }
    if (ev.target.id !== 'ekVSuche' || dz?.art !== 'vorgaben') return;
    dz.suche = ev.target.value; $('#ekVListe').innerHTML = vorgabenListeHtml();
  });
  document.addEventListener('change', ev => { // „bisherige Abteilung bleibt“ übersteht das Neuzeichnen beim Weitertippen
    if (ev.target.id === 'ekNAbtDazu' && dz?.art === 'neu') dz.abtDazu = ev.target.checked;
  });
  document.addEventListener('change', ev => {
    if ((ev.target.id !== 'ekVFilter' && ev.target.id !== 'ekVSort') || dz?.art !== 'vorgaben') return;
    if (ev.target.id === 'ekVSort') dz.sort = ev.target.value; else dz.filter = ev.target.value;
    $('#ekVListe').innerHTML = vorgabenListeHtml();
  });
  document.addEventListener('change', ev => {
    if (ev.target.matches('[data-ek-neuwo]')) { // Einstellung „Neuer Eintrag“: eines muss angehakt bleiben
      const wahl = [...document.querySelectorAll('[data-ek-neuwo]')].filter(c => c.checked).map(c => c.dataset.ekNeuwo);
      if (!wahl.length) ev.target.checked = true;
      else { localStorage.setItem(NEU_KEY, JSON.stringify(wahl)); ui.text = ''; ui.suche = ''; ui.block = null; ui.frage = null; }
      $('#ekNeuWoHinweis').textContent = t(wahl.length ? 'einkauf.neuWoHinweis' : 'einkauf.neuWoEines');
      return;
    }
    if (ev.target.id === 'ekEGruppe') { // „＋ Neue Gruppe …“: Namensfeld einblenden
      const neu = ev.target.value === '__neu';
      $('#ekENeuGruppeZeile').hidden = !neu;
      if (neu) $('#ekENeuGruppe')?.focus();
      return;
    }
    if (!ev.target.matches('[data-ek-laden]')) return;
    if (ev.target.value === '__neu') { ev.target.value = Z.laden; ladenDialog(true); return; }
    Z.laden = ev.target.value; speichere(); neuListe();
  });
}

// Für Tests: Zugriff auf den Zustand
export const _zustand = () => Z;

// ---------- Baustein (Aufbau siehe bausteine.js) ----------
export const einkaufen = {
  id: 'einkaufen',
  block: 'app.es.blockEinkaufen',
  zeichnetSelbst: true, // sonst ginge beim Tippen die Tastatur zu, sobald jemand anderes etwas einträgt
  tabs: () => einkaufTabs(),
  zeichne: () => zeichneEinkaufen(),
  einstellungen: () => einkaufEinstellungen(),
  marke: () => (einkaufTest() ? 'test' : 'produktiv'),
  testGemerkt: () => testGemerkt(),
  testGespeichert: () => !!testFortsetzen(echt.ich),
  testBereit: () => echt.bereit(),
  testEin,
  testAus,
  testEnde: () => testBeenden(),
};
