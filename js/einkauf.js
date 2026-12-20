// Kernlogik der Einkaufslisten (ohne Oberfläche, ohne Speicher): Schreibweisen, Mengen, Abteilungen,
// Rundgang-Sortierung, Abhaken mit Rückgängig, Archiv. Reine Funktionen auf einem Zustandsobjekt, damit sie sich testen lassen
// (siehe Werkstatt: Scripts/teste_einkauf.mjs).
//
// Zustand:
//   { v, listen:[{ id, name, farbe, schema, privat, archiviert, bloecke:[{id,name,eltern|null,archiviert}],  // Blöcke bilden einen Baum (beliebig tief)
//                  eintraege:[{ id, name, menge, notiz, block|null, erledigt|null }] }],
//     katalog:{ [normalform]: { name, abt|null, menge } },      // gemeinsame Vorgabenliste aller Listen
//     laeden:[{ id, name, reihenfolge:[abt-Ids] }], laden, aktiv }

// Abteilungen in der Reihenfolge eines typischen Supermarkt-Rundgangs (Namen kommen über t('einkauf.abt.<id>'))
// (Der Bäcker kommt in den Läden hier erst am Ende der Tour, darum steht „backwaren“ zuletzt.)
export const SUPERMARKT = ['obst', 'milch', 'kaese', 'wurst', 'fleisch', 'fisch', 'tiefkuehl', 'konserven', 'trocken',
  'gewuerze', 'fruehstueck', 'suesses', 'getraenke', 'drogerie', 'haushalt', 'nonfood', 'backwaren'];
export const BAUMARKT = ['eisenwaren', 'werkzeug', 'sanitaer', 'elektro', 'holz', 'farben', 'garten'];
export const APOTHEKE = ['medikamente', 'vitamine', 'verband'];
export const ALLE_ABT = [...SUPERMARKT, ...BAUMARKT, ...APOTHEKE, 'sonstiges'];
// Ladenarten: jede Liste hat eine Art (liste.schema), jede Abteilung kann mehrere tragen und erscheint dann in allen diesen Listenarten
export const ARTEN = ['supermarkt', 'wochenmarkt', 'metzger', 'apotheke', 'drogerie', 'baumarkt'];
const STANDARD_ARTEN = Object.fromEntries([...SUPERMARKT.map(id => [id, ['supermarkt']]), ...BAUMARKT.map(id => [id, ['baumarkt']]), ...APOTHEKE.map(id => [id, ['apotheke']])]);
for (const id of ['obst', 'kaese', 'fleisch', 'fisch']) STANDARD_ARTEN[id].push('wochenmarkt'); // Wochenmarkt: Gemüse, Käse, Fleisch, Fisch
for (const id of ['wurst', 'fleisch']) STANDARD_ARTEN[id].push('metzger');
STANDARD_ARTEN.drogerie.push('drogerie', 'apotheke');
STANDARD_ARTEN.haushalt.push('drogerie');
export const artVon = liste => (ARTEN.includes(liste?.schema) ? liste.schema : 'supermarkt'); // „einfach“ und Unbekanntes gelten wie Supermarkt
export const SCHEMEN = ['supermarkt', 'baumarkt', 'einfach']; // „einfach“: nur eine Liste, ohne Abteilungen und Rundgang (z. B. „Bring mir bitte mit“)
export const FARBEN = ['#9d5a3d', '#4d6a1d', '#2f6f9f', '#8a4f9e', '#b3261e', '#b87000'];
export const MAX_ABGEHAKT = 20; // „Zuletzt abgehakt“: die neuesten 20, der älteste fliegt heraus

const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- Schreibweisen ----------

// Einheitliche Form zum Vergleichen: Kleinschreibung, ä=ae, ö=oe, ü=ue, ß=ss, Akzente weg, Satzzeichen weg, Leerzeichen ordnen.
export function normalform(text) {
  return String(text ?? '').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
// „und“ und „&“ sind gleich: „Wurst und Käse“ meint die Vorgabe „Wurst & Käse“ und umgekehrt („&“ fällt schon in der
// Normalform weg). Nur zum Vergleichen; die Schlüssel in der Datenbank bleiben, wie sie sind.
const ohneUnd = key => key.split(' ').filter(w => w !== 'und').join(' ');
// Zum Vergleichen außerdem: „Sauce“ und „Soße“ sind dasselbe (auch in „Sojasauce“).
export const vergleich = name => ohneUnd(normalform(name)).replace(/sauce/g, 'sosse');
// Vorgaben können weitere Namen tragen („auch bekannt als“, Feld „auch“): „Garnelen“ meint dann die Vorgabe „Shrimps“.
// Ein gleichnamiger Schlüssel geht immer vor.
export function katalogSchluessel(katalog, name) {
  const k = normalform(name);
  if (katalog[k]) return k;
  const g = vergleich(name);
  if (!g) return k;
  const alle = Object.keys(katalog);
  return alle.find(s => vergleich(s) === g) || alle.find(s => katalog[s].auch?.some(a => vergleich(a) === g)) || k;
}
// Noch gröber (ae→a …): findet auch „Kase“ für „Käse“. Nur für Vorschläge, nie zum automatischen Zusammenführen.
const grob = key => key.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');

// Editierabstand; ein Buchstabendreher (Joghrut ↔ Joghurt) zählt als ein Fehler
export function editierabstand(a, b) {
  if (a === b) return 0;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
const erlaubterAbstand = laenge => (laenge >= 8 ? 2 : laenge >= 5 ? 1 : 0); // kurze Wörter (Eis, Reis, Mais) nie „ähnlich“

// Ähnlichster vorhandener Katalog-Eintrag zu einer Eingabe (nur Vorschlag „Meintest du …?“), oder null
const FUELLWOERTER = ['fur', 'mit', 'zu', 'zum', 'zur', 'im', 'in']; // in der groben Form: „für“ = „fur“
const sinnWorte = s => s.split(' ').filter(w => w && !FUELLWOERTER.includes(w)).sort().join(' ');
export function aehnlich(katalog, text) {
  const k = katalogSchluessel(katalog, text);
  if (!k || katalog[k]) return null;
  const g = grob(vergleich(text));
  if (!g) return null;
  const namen = Object.entries(katalog).flatMap(([schluessel, e]) => [schluessel, ...(e.auch ?? [])].map(s => [grob(vergleich(s)), e]));
  const ganzeWoerter = new Set(namen.flatMap(([gs]) => gs.split(' ')));
  // abgebrochen („Toma“): ein Wort ab 4 Buchstaben, das so nirgends vorkommt und dem höchstens 3 Buchstaben fehlen
  const abbruch = g.length >= 4 && !g.includes(' ') && !ganzeWoerter.has(g);
  let bester = null;
  for (const [gs, e] of namen) {
    const worte = gs.split(' ');
    let d = null;
    if (g === gs || g.replace(/ /g, '') === gs.replace(/ /g, '')) d = 0.5;
    else if (g.includes(' ') && sinnWorte(g) === sinnWorte(gs)) d = 0.6; // vertauscht: „Fett für Fondue“ = „Fondue-Fett“
    else if (worte.length > 1 && !g.includes(' ') && ergibt(g, worte)) d = 0.7; // „Schokopudding“ = „Pudding, Schoko“
    else {
      const abstand = editierabstand(g, gs);
      if (abstand <= erlaubterAbstand(Math.min(g.length, gs.length))) d = abstand;
      else if (abbruch && gs.startsWith(g) && !gs.includes(' ') && gs.length - g.length <= 3) d = 0.8;
    }
    if (d === null) continue;
    if (!bester || d < bester.d || (d === bester.d && (e.n ?? 0) > (bester.n ?? 0))) bester = { d, name: e.name, n: e.n };
  }
  return bester ? bester.name : null;
}

// Ergeben alle Wörter einer Vorgabe zusammen genau das Getippte? „schokopudding“ = „Pudding, Schoko“, „tomatensuppe“ = „Suppe, Tomate“.
// Zwischen den Teilen darf ein Fugen-n/-s dazukommen oder ein End-e wegfallen („Kirschjoghurt“).
function ergibt(wort, teile) {
  if (!teile.length) return wort === '';
  return teile.some((teil, i) => {
    const rest = teile.filter((_, j) => j !== i);
    const formen = [teil, teil + 'n', teil + 's'];
    if (rest.length) formen.push(teil.replace(/e$/, ''));
    return formen.some(f => wort.startsWith(f) && ergibt(wort.slice(f.length), rest));
  });
}

// Vorschläge beim Tippen: erst Wortanfang, dann enthalten, dann zusammengesetzte Wörter; häufig Benutzte zuerst.
// `nurDirekt` lässt die zusammengesetzten weg (für die Frage, ob ein Produkt neu ist).
export function vorschlaege(katalog, text, max = 6, { nurDirekt = false } = {}) {
  const roh = normalform(text);
  const k = ohneUnd(roh) || roh;
  if (!k) return [];
  const getippt = k.split(' ');
  const zusammen = getippt.join('');
  const treffer = [];
  // wie gut passt das Getippte zu einem Namen (Schlüssel oder weiterer Name)? rang < 0 = gar nicht
  const bewerte = (schluessel, mitTeilen) => {
    const worte = schluessel.split(' ');
    let rang = schluessel.startsWith(k) ? 0 : worte.some(w => w.startsWith(k)) ? 1 : schluessel.includes(k) ? 2 : -1;
    let teil = 0; // Länge des getroffenen Wortteils: je länger, desto weiter vorn
    if (rang < 0 && !nurDirekt) {
      // alle Wörter in beliebiger Reihenfolge („Schoko Pudding“) oder zusammengeschrieben („Schokopudding“)
      if (getippt.every(g => worte.some(w => w.startsWith(g))) || ergibt(zusammen, worte)) rang = 3;
      else if (mitTeilen) { // nur ein Teil passt (ab 5 Buchstaben). Das Wortende sagt, was es ist („Schokomilch“ ist eine Milch), darum vor dem Anfang („Schoko…“).
        const laenge = passt => Math.max(0, ...worte.filter(w => w.length >= 5 && getippt.some(g => passt(g, w))).map(w => w.length));
        const ende = laenge((g, w) => g.endsWith(w)), anfang = laenge((g, w) => g.startsWith(w));
        if (ende || anfang) { rang = ende ? 4 : 5; teil = ende || anfang; }
      }
    }
    return { rang, teil };
  };
  const schreibweisen = s => [s, s.replace(/sosse/g, 'sauce'), s.replace(/sauce/g, 'sosse')];
  for (const [voll, e] of Object.entries(katalog)) {
    const namen = [[ohneUnd(voll) || voll, true], ...(e.auch ?? []).map(a => [ohneUnd(normalform(a)), false])];
    let bester = null;
    for (const [name, mitTeilen] of namen) {
      for (const s of new Set(schreibweisen(name))) {
        const w = bewerte(s, mitTeilen);
        if (w.rang >= 0 && (!bester || w.rang < bester.rang || (w.rang === bester.rang && w.teil > bester.teil))) bester = w;
      }
    }
    if (bester) treffer.push({ ...bester, e });
  }
  treffer.sort((a, b) => a.rang - b.rang || b.teil - a.teil || (b.e.n ?? 0) - (a.e.n ?? 0) || a.e.name.localeCompare(b.e.name, 'de'));
  return treffer.slice(0, max).map(x => x.e.name);
}

// ---------- Mengen ----------

// Je Sprache eigene Einheiten und Zahlwörter. Die App stellt mit setzeErkennung() ihre Sprache ein; Standard ist Deutsch.
// Weitere Sprache: hier einen Satz ergänzen (ohne eigenen Satz gilt der deutsche).
const DE = {
  einheit: 'kg|kilo|kilogramm|g|gramm|pfund|mg|ml|cl|l|liter|stk\\.?|st\\.?|stück|packungen?|pckg?\\.?|pck\\.?|pkg?\\.?|ltr\\.?|packs?|päckchen|dosen?|flaschen?|boxen|box|kisten?|kästen|kasten|kartons?|paletten?|beutel|gläser|glas|bunde?|bund|netze?|netz|tüten?|rollen?|becher|stangen?',
  zahlwort: { ein: '1', eine: '1', einen: '1', zwei: '2', drei: '3', vier: '4', fünf: '5' },
  mindest: 'mind\\.?|mindestens|min\\.?', mindestText: 'mind.',
  davor: '', vorab: [], malHinten: false,
};
const EN = {
  einheit: '(?:kg|kilos?|kilograms?|g|grams?|mg|ml|cl|l|litres?|liters?|ltr\\.?|lbs?|pounds?|oz|ounces?|pints?|gallons?|pieces?|pcs\\.?|pc|packets?|packs?|pkts?|pkg|cans?|tins?|bottles?|boxes|box|bags?|jars?|bunches|bunch|cartons?|crates?|trays?|tubs?|tubes?|rolls?|loaves|loaf|slices?|dozen|punnets?|multipacks?|sachets?|blocks?|heads?)(?!\\s+openers?\\b)', // „a tin opener“ ist keine Dose
  zahlwort: { a: '1', an: '1', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12' },
  mindest: 'at least|minimum|min\\.?', mindestText: 'min.',
  davor: '(?:of\\s+)?', // „2 bags of rice“ → „rice“
  vorab: [[/^half a dozen\s+/i, '6 '], [/^a couple of\s+/i, '2 ']], malHinten: true, // „milk x2“
};
const ZAHL = '\\d+(?:[.,]\\d+)?';
function muster({ einheit, zahlwort, mindest, davor, ...rest }) {
  const E = `(?:${einheit})`;
  return {
    ...rest, zahlwort,
    VORNE: new RegExp(`^(${ZAHL})\\s*(x|×)?\\s*(${E})?\\s+(\\S.*)$`, 'i'),
    HINTEN: new RegExp(`^(\\S.*?)\\s+(${ZAHL})\\s*(x|×|${E})\\s*$`, 'i'),
    MINDEST: new RegExp(`^(?:${mindest})\\s+(${ZAHL})\\s*(${E})?\\s+${davor}(\\S.*)$`, 'i'),
    EIN: new RegExp(`^(${Object.keys(zahlwort).join('|')})\\s+(${E})\\s+${davor}(\\S.*)$`, 'i'),
    davor: davor ? new RegExp(`^${davor}`, 'i') : null,
  };
}
const MUSTER = { de: muster(DE), en: muster(EN) };
let erkennung = 'de';
export const setzeErkennung = sprache => { erkennung = MUSTER[sprache] ? sprache : 'de'; };
const HINTEN_ZAHL = /^(\S.*?)\s+(\d{1,2})\s*$/;
const HINTEN_MAL = /^(\S.*?)\s+[x×]\s?(\d{1,2})$/i;

// „2 Käse“, „Hack 500g“, „1 Kiste Bier“, „mind. 5 Stück Brötchen“ (englisch: „2 bags of rice“, „a dozen eggs“) → { name, menge }.
// Zahlen, die zum Produkt gehören (4711, „Quark (40 %)“, „Fünf-Gewürze-Pulver“), werden nicht abgetrennt.
// Die erzeugte Menge muss selbst wieder lesbar sein: Vorschläge setzen sie vor den Produktnamen und lesen neu.
export function parseMenge(eingabe) {
  const R = MUSTER[erkennung];
  let text = String(eingabe ?? '').trim().replace(/\s+/g, ' ');
  for (const [von, zu] of R.vorab) text = text.replace(von, zu);
  let m;
  if ((m = text.match(R.MINDEST))) return { name: m[3], menge: `${R.mindestText} ${m[1]}${m[2] ? ' ' + m[2] : ''}` };
  if ((m = text.match(R.EIN))) return { name: m[3], menge: `${R.zahlwort[m[1].toLowerCase()]} ${m[2]}` };
  if ((m = text.match(R.VORNE))) {
    const zahl = parseFloat(m[1].replace(',', '.'));
    const einheit = m[3];
    if (!einheit && (zahl > 99 || /^[%(]/.test(m[4]))) return { name: text, menge: '' }; // 4711 …, „40 %“
    return { name: einheit && R.davor ? m[4].replace(R.davor, '') : m[4], menge: [m[1], m[2] ? '×' : '', einheit].filter(Boolean).join(' ').replace(' ×', '×') };
  }
  if ((m = text.match(R.HINTEN))) return { name: m[1], menge: `${m[2]}${/^(x|×)$/i.test(m[3]) ? '×' : ' ' + m[3]}` };
  if (R.malHinten && (m = text.match(HINTEN_MAL))) return { name: m[1], menge: `${m[2]}×` };
  if ((m = text.match(HINTEN_ZAHL)) && !/[%(]$/.test(m[1]) && !/\d$/.test(m[1])) return { name: m[1], menge: m[2] };
  return { name: text, menge: '' };
}

// ---------- Abteilung aus Stichworten (ohne KI) ----------

// Reihenfolge zählt: der erste Treffer gewinnt. Stichworte stehen in Normalform (ae, oe, ue, ss).
// Eindeutig englische Stichworte stehen immer vorne, sonst zählt zuerst die Liste der eingestellten Sprache.
const VORNE_REGELN = [
  ['getraenke', /\bjuice\b/], ['tiefkuehl', /\bfrozen\b|ice cream/], // eindeutig englisch, darum vorne
];
const REGELN_DE = [
  ['wurst', /brotaufstrich/], // herzhafter Aufstrich liegt in der Kühltheke, nicht beim Bäcker („Brot…“ würde sonst zu Backwaren führen)
  ['trocken', /milchreis|reismehl/], ['kaese', /kaese|mozzarella|parmesan|gouda|emmentaler|camembert|gorgonzola|feta|raclette/],
  ['wurst', /wurst|wuerstchen|nuernberger|frankfurter|salami|schinken|speck|aufschnitt|mortadella|cabanossi|leberkaese/],
  ['fisch', /fisch|lachs|forelle|thunfisch|garnele|hering/],
  ['fleisch', /fleisch|\bhack|steak|huhn|haehnchen|\bpute|\bgans\b|\bente\b|kotelett|schnitzel|\bfilet|gulasch|braten/],
  ['tiefkuehl', /tiefkuehl|\beis\b|speiseeis|eiscreme|pizza|pommes|maultasche|knoedel/],
  ['konserven', /passierte|tomatenmark|rote beete|\bdose|konserve|\bmais\b|erbsen|linsen|oliven|cornichons|suppe/],
  ['getraenke', /wasser|saft\b|limo|cola|\bbier|bier\b|\bwein|wein\b|sekt|schnaps|likoer|cidre|sirup|aperol|\brum\b|vodka|\bgin\b|\bmate\b|brause/],
  ['milch', /milch|joghurt|quark|sahne|creme fraiche|butter|\beier\b|^ei$|frischkaese|pudding|kefir|schmand|margarine/],
  ['backwaren', /\bbrot|broetchen|brezel|kuchen|croissant|baguette|toast|knaeckebrot|ciabatta|gebaeck/],
  ['fruehstueck', /kaffee|\btee\b|tee\b|kakao|marmelade|konfituere|honig|nutella|ahornsirup|aufstrich|muesli|cornflakes/],
  ['suesses', /schoko|keks|bonbon|gummi|chips|nuss|nuesse|erdnuss|praline|knabber|riegel|lakritz|kaugummi|haribo/],
  ['obst', /apfel|aepfel|birne|banane|orange|zitrone|limette|beere|traube|kirsche|melone|mango|ananas|kiwi|tomate|gurke|salat|paprika|karotte|moehre|kartoffel|zwiebel|knoblauch|\blauch|kohl|brokkoli|pilz|champignon|radieschen|ingwer|zucchini|aubergine|fenchel|spargel|kraeuter|petersilie|basilikum|gemuese|obst/],
  ['gewuerze', /\bsalz|pfeffer|gewuerz|essig|oel\b|\boel|sauce|sosse|ketchup|senf|mayonnaise|bruehe|curry|paprikapulver|zimt|vanille|dressing|majo/],
  ['trocken', /nudel|spaghetti|\breis|reis\b|mehl|zucker|backpulver|natron|gelatine|haferflocken|griess|couscous|panade|hefe/],
  ['drogerie', /zahn|seife|duschgel|shampoo|\bdeo\b|haarspray|pflaster|rasier|\bcreme\b|tampon|binden|watte|q tips|taschentuch|\bbad\b|badezusatz|mundwasser|sonnencreme|medizin/],
  ['haushalt', /reiniger|spuelmittel|spuelmaschine|muellbeutel|muellsack|kuechenrolle|backpapier|alufolie|frischhaltefolie|schwamm|waschmittel|weichspueler|toilettenpapier|klopapier|rohrfrei|kerze|batterie|gluehbirne/],
];
const REGELN_EN = [
  ['drogerie', /tooth(paste|brush)|\bsoap\b|shower gel|deodorant|sun ?cream|\bplasters?\b|razor|\btissues?\b/],
  ['haushalt', /washing|detergent|cleaner|bin (bags|liners)|toilet (paper|roll)|kitchen roll|\bfoil\b|cling film|sponge|batter(y|ies)|candles?/],
  ['wurst', /sausages?|\bham\b|\bbacon\b|cold cuts/],
  ['fisch', /\bfish\b|salmon|\btuna\b|prawns?|shrimp|trout|herring/],
  ['fleisch', /\bmeat\b|\bmince\b|chicken|turkey|\bbeef\b|\bpork\b|\blamb\b/],
  ['kaese', /cheese|cheddar/],
  ['konserven', /\btins?\b|canned|tinned|\bbeans\b|lentils|chickpeas|\bsoup\b|passata/],
  ['getraenke', /\bwater\b|lemonade|\bbeer\b|\bwine\b|\bdrinks?\b/],
  ['milch', /\bmilk\b|yogh?urt|\bcream\b|\beggs?\b/],
  ['backwaren', /\bbread\b|\brolls?\b|bagels?|\bcake\b/],
  ['fruehstueck', /coffee|\btea\b|cocoa|\bjam\b|\bhoney\b|cereals?/],
  ['suesses', /chocolate|biscuits?|cookies?|\bcrisps\b|\bsweets\b|\bnuts\b|chewing gum/],
  ['gewuerze', /\bsalt\b|\bpepper\b|spices?|vinegar|\boil\b|mustard|stock cube|\bbroth\b|\bstock\b/],
  ['trocken', /\bpasta\b|noodles|\brice\b|\bflour\b|\bsugar\b|baking|\byeast\b|\boats\b/],
  ['obst', /apples?\b|pears?\b|bananas?|lemons?\b|berr(y|ies)|grapes|tomato(es)?|cucumber|lettuce|peppers\b|carrots?|potato(es)?|onions?|garlic|mushrooms?|fruit|vegetables?/],
];
const REGELN = { de: [...VORNE_REGELN, ...REGELN_DE, ...REGELN_EN], en: [...VORNE_REGELN, ...REGELN_EN, ...REGELN_DE] };
export function abteilungVorschlag(name) {
  const k = normalform(name);
  for (const [abt, re] of REGELN[erkennung]) if (re.test(k)) return abt;
  return null;
}

// ---------- Zustand ----------

export function leererZustand() {
  return {
    v: 1, listen: [], katalog: {}, aktiv: null,
    laeden: [{ id: 'markt1', name: 'Markt 1', reihenfolge: [...SUPERMARKT] }], laden: 'markt1',
  };
}

// Eine private Liste sehen nur ihr Besitzer (z.ich = E-Mail dieses Kontos; ohne gemeinsame Datenbank ist alles sichtbar). Kein echter Schutz, nur Ausblenden.
export const sichtbarFuer = (z, l) => !l.privat || !l.besitzer || l.besitzer === (z.ich ?? '');
export const aktiveListen = z => z.listen.filter(l => !l.archiviert && sichtbarFuer(z, l));
export const sichtbareListen = (z, privatErlaubt = true) => aktiveListen(z).filter(l => privatErlaubt || !l.privat);
export const findeListe = (z, id) => z.listen.find(l => l.id === id);

export function neueListe(z, { name, farbe, schema = 'supermarkt', privat = false }) {
  const nr = z.listen.length;
  const l = { id: neueId(), name: String(name).trim() || 'Liste', farbe: farbe ?? FARBEN[nr % FARBEN.length], schema, privat, besitzer: privat ? z.ich ?? '' : '', archiviert: false, bloecke: [], eintraege: [] };
  z.listen.push(l);
  z.aktiv ??= l.id;
  return l;
}
// Block anlegen (auf oberster Ebene oder als Untergruppe eines anderen Blocks)
export function neuerBlock(liste, name, eltern = null) {
  const n = String(name).trim();
  if (!n) return null;
  const vorhanden = liste.bloecke.find(b => !b.archiviert && (b.eltern ?? null) === (eltern ?? null) && normalform(b.name) === normalform(n));
  if (vorhanden) return vorhanden;
  const b = { id: neueId(), name: n, eltern: eltern ?? null, archiviert: false };
  liste.bloecke.push(b);
  return b;
}
// Gruppe unter ihren Geschwistern (gleiche Obergruppe) verschieben: 'oben' (ganz nach oben), 'hoch' (eine Stelle) oder 'runter'.
// Archivierte Gruppen zählen nicht mit. Einträge ohne Gruppe stehen immer vor allen Gruppen. Gibt zurück, ob sich etwas geändert hat.
export function verschiebeBlock(liste, id, wohin) {
  const b = liste.bloecke.find(x => x.id === id);
  if (!b) return false;
  const geschwister = liste.bloecke.filter(x => !x.archiviert && (x.eltern ?? null) === (b.eltern ?? null));
  const i = geschwister.indexOf(b);
  const j = wohin === 'oben' ? 0 : wohin === 'hoch' ? i - 1 : i + 1;
  if (j < 0 || j >= geschwister.length || j === i) return false;
  liste.bloecke.splice(liste.bloecke.indexOf(b), 1);
  const z = liste.bloecke.indexOf(geschwister[j]);
  liste.bloecke.splice(wohin === 'runter' ? z + 1 : z, 0, b);
  return true;
}
// Wo steht die Gruppe unter ihren Geschwistern? { oben: ganz oben, unten: ganz unten }
export function blockLage(liste, id) {
  const b = liste.bloecke.find(x => x.id === id);
  const geschwister = b ? liste.bloecke.filter(x => !x.archiviert && (x.eltern ?? null) === (b.eltern ?? null)) : [];
  const i = geschwister.indexOf(b);
  return { oben: i <= 0, unten: i < 0 || i >= geschwister.length - 1 };
}
// Gruppe durch Ziehen an eine andere Stelle unter ihren Geschwistern setzen: vor die Gruppe „vorId“, sonst ans Ende.
export function setzeBlockVor(liste, id, vorId = null) {
  const b = liste.bloecke.find(x => x.id === id);
  if (!b || vorId === id) return false;
  const geschwister = liste.bloecke.filter(x => !x.archiviert && (x.eltern ?? null) === (b.eltern ?? null));
  const vor = vorId ? geschwister.find(x => x.id === vorId) : null;
  if (vorId && !vor) return false;
  const i = geschwister.indexOf(b);
  if (vor ? geschwister[i + 1] === vor : i === geschwister.length - 1) return false; // steht schon da
  liste.bloecke.splice(liste.bloecke.indexOf(b), 1);
  liste.bloecke.splice(vor ? liste.bloecke.indexOf(vor) : liste.bloecke.length, 0, b);
  return true;
}
// Kette vom obersten Block bis zu diesem Block (leer für „kein Block“)
export function blockKette(liste, id) {
  const kette = [];
  let b = liste.bloecke.find(x => x.id === id);
  while (b && kette.length < 50) { kette.unshift(b); b = b.eltern ? liste.bloecke.find(x => x.id === b.eltern) : null; }
  return kette;
}
export const blockPfad = (liste, id) => blockKette(liste, id).map(b => b.name);
// Ein Block ist nur sichtbar, wenn er und alle Blöcke darüber nicht archiviert sind
export const blockSichtbar = (liste, id) => !id || (blockKette(liste, id).length > 0 && blockKette(liste, id).every(b => !b.archiviert));
const nachkommen = (liste, id) => {
  const ids = [];
  const sammle = e => { for (const b of liste.bloecke.filter(x => x.eltern === e)) { ids.push(b.id); sammle(b.id); } };
  sammle(id);
  return ids;
};

const ersteGross = s => s.charAt(0).toLocaleUpperCase('de') + s.slice(1);

// Eintrag in den Katalog bringen (Schreibweise vereinheitlichen) und zurückgeben
export function katalogEintrag(z, name) {
  const k = katalogSchluessel(z.katalog, name);
  if (!z.katalog[k]) { const v = abteilungVorschlag(name); z.katalog[k] = { name: ersteGross(name.trim()), abt: abtIds(z).includes(v) ? v : null, menge: '', n: 0, neu: true }; }
  return z.katalog[k];
}

// Text aus dem Eingabefeld auf die Liste setzen. art: 'neu' | 'schon' (steht in diesem Block schon, unerledigt) | 'leer'
export function fuegeHinzu(z, liste, text, blockId = null, abt = null) {
  const p = parseMenge(text);
  const name = p.name.trim();
  const k = normalform(name);
  if (!k) return { art: 'leer' };
  const einfach = liste.schema === 'einfach';
  // Einfache Listen berühren die gemeinsame Vorgabenliste (Namen, Abteilungen, Mengen) nicht
  const kat = einfach ? { name: ersteGross(name), menge: '', n: 0 } : katalogEintrag(z, name);
  const wunsch = !einfach && abt && abtIds(z).includes(abt) ? abt : null; // gewünschte Abteilung (z. B. gewählte Variante)
  // derselbe Artikel unter anderem Namen („Garnelen“ / „Shrimps“) zählt als schon eingetragen
  const gleich = einfach ? vergleich : n => katalogSchluessel(z.katalog, n);
  const doppelt = liste.eintraege.find(e => !e.erledigt && (e.block ?? null) === (blockId ?? null) && gleich(e.name) === gleich(kat.name) && (!wunsch || abtDesEintrags(z, e) === wunsch));
  if (doppelt) return { art: 'schon', eintrag: doppelt };
  const e = { id: neueId(), name: kat.name, menge: p.menge || kat.menge || '', notiz: '', block: blockId, erledigt: null };
  if (p.menge) kat.menge = p.menge; // merkt sich die zuletzt benutzte Menge
  kat.n = (kat.n ?? 0) + 1; // wie oft das Produkt auf eine Liste kam (für das Aufräumen der Vorgabenliste)
  if (!einfach) kat.zuletzt = Date.now();
  liste.eintraege.push(e);
  const neuK = !!kat.neu && kat.n === 1;
  if (wunsch) {
    if (!kat.abt || neuK) { kat.abt = wunsch; delete kat.neu; } // wer in „Käse“ tippt, meint Käse
    else if (kat.abt !== wunsch) e.abt = wunsch; // sonst gilt die Abteilung nur für diesen Eintrag
  } else if (!einfach) {
    const passt = varianteFuerArt(z, kat, artVon(liste)); // Liste, in die die Hauptabteilung nicht gehört (Maultaschen beim Metzger)
    if (passt) e.abt = passt;
  }
  return { art: 'neu', eintrag: e, neuImKatalog: neuK, abtOffen: !kat.abt };
}

// ---------- Vorgabenliste bearbeiten ----------

// Name, Abteilung und Standardmenge einer Vorgabe ändern. Ändert sich der Name, ziehen Einträge mit dem alten Namen in den
// Listen mit (sonst verlören sie ihre Abteilung). Gibt es den neuen Namen schon als andere Vorgabe: { art: 'vorhanden' }.
// Gehört die Abteilung der Vorgabe nicht zur Art der Liste, aber eine der weiteren: diese nehmen
function varianteFuerArt(z, kat, art) {
  const passt = new Set(abtVonArt(z, art));
  return !kat.abt || passt.has(kat.abt) ? null : (kat.weitere ?? []).find(a => passt.has(a)) ?? null;
}

// Weitere Namen aufräumen: ohne Leeres, Doppeltes und den eigenen Namen
export function saubereNamen(liste, eigener) {
  const gesehen = new Set([vergleich(eigener)]);
  return (liste ?? []).map(s => ersteGross(String(s ?? '').trim())).filter(s => {
    const v = vergleich(s);
    if (!v || gesehen.has(v)) return false;
    gesehen.add(v);
    return true;
  });
}
// Gehört einer der Namen schon zu einer anderen Vorgabe? { name, bei } oder null. eigen = Schlüssel der bearbeiteten Vorgabe
export function namenKonflikt(z, eigen, liste) {
  for (const name of liste) {
    const k = katalogSchluessel(z.katalog, name);
    if (z.katalog[k] && k !== eigen) return { name, bei: z.katalog[k].name };
  }
  return null;
}

export function aendereVorgabe(z, key, { name, abt, menge, auch }) {
  const alt = z.katalog[key];
  const neuerName = ersteGross(String(name ?? '').trim());
  const nk = normalform(neuerName);
  if (!alt || !nk) return { art: 'leer' };
  const da = katalogSchluessel(z.katalog, neuerName); // auch als weiterer Name einer anderen Vorgabe vergeben?
  if (nk !== key && da !== key && z.katalog[da]) return { art: 'vorhanden', name: z.katalog[da].name };
  const neu = { ...alt, name: neuerName, abt: abt || null, menge: String(menge ?? alt.menge ?? '').trim() };
  delete neu.neu;
  const namen = saubereNamen(auch ?? alt.auch, neuerName);
  if (namen.length) neu.auch = namen; else delete neu.auch;
  if (neu.weitere) { neu.weitere = neu.weitere.filter(a => a !== neu.abt); if (!neu.weitere.length) delete neu.weitere; }
  if (nk !== key) {
    delete z.katalog[key];
    for (const l of z.listen) if (l.schema !== 'einfach') for (const e of l.eintraege) if (normalform(e.name) === key) e.name = neuerName;
  }
  z.katalog[nk] = neu;
  return { art: 'ok', key: nk };
}
// Nur die Schreibweise eines Produkts ändern (z. B. „Pudding, schoko“ → „Pudding, Schoko“): gilt in der Vorgabenliste und für alle Einträge
export function setzeSchreibweise(z, name) {
  const n = ersteGross(String(name ?? '').trim());
  const k = normalform(n);
  if (!k) return null;
  if (z.katalog[k]) z.katalog[k].name = n;
  for (const l of z.listen) if (l.schema !== 'einfach') for (const e of l.eintraege) if (normalform(e.name) === k) e.name = n;
  return n;
}
export function neueVorgabe(z, name, abt, menge, auch) {
  const n = ersteGross(String(name ?? '').trim());
  const k = katalogSchluessel(z.katalog, n);
  if (!k) return { art: 'leer' };
  if (z.katalog[k]) return { art: 'vorhanden', name: z.katalog[k].name };
  const namen = saubereNamen(auch, n);
  z.katalog[k] = { name: n, abt: abt || null, menge: String(menge ?? '').trim(), n: 0, ...(namen.length ? { auch: namen } : {}) };
  return { art: 'ok', key: k };
}
export function loescheVorgabe(z, key) { delete z.katalog[key]; }

// Abteilung eines Eintrags: eine eigene Abteilung am Eintrag (z. B. „Leberwurst von der Theke“) geht vor der Abteilung der Vorgabe
export function abtDesEintrags(z, e) {
  if (e.abt && abtIds(z).includes(e.abt)) return e.abt;
  return z.katalog[katalogSchluessel(z.katalog, e.name)]?.abt ?? null;
}
// Nur für diesen Eintrag eine andere Abteilung als in der Vorgabe wählen („“ oder die Abteilung der Vorgabe = wieder der Vorgabe folgen).
// Die Vorgabe merkt sich die weiteren Abteilungen, damit sie bei den Vorschlägen als Varianten angeboten werden.
export function setzeEintragAbt(z, e, abt) {
  const kat = z.katalog[katalogSchluessel(z.katalog, e.name)];
  if (!abt || abt === kat?.abt) { delete e.abt; return; }
  e.abt = abt;
  if (kat) kat.weitere = [...new Set([...(kat.weitere ?? []), abt])];
}
// Abteilungen, in denen ein Produkt vorkommt: erst die der Vorgabe, dann die weiteren
export function vorgabeVarianten(z, key) {
  const kat = z.katalog[key];
  if (!kat) return [];
  const ids = abtIds(z);
  return [...new Set([kat.abt, ...(kat.weitere ?? [])])].filter(a => a && ids.includes(a));
}
// Weitere Abteilungen eines Produkts nur in der Vorgabe merken (ohne weiteren Eintrag): sie erscheinen beim nächsten Mal als Varianten-Vorschläge
export function merkeWeitereAbt(z, name, abts) {
  const kat = z.katalog[katalogSchluessel(z.katalog, name)];
  if (!kat) return;
  const ids = abtIds(z);
  const neu = (abts ?? []).filter(a => a && ids.includes(a) && a !== kat.abt);
  if (neu.length) kat.weitere = [...new Set([...(kat.weitere ?? []), ...neu])];
}
export function setzeAbteilung(z, name, abt) {
  const kat = katalogEintrag(z, name);
  kat.abt = abt || null;
  if (kat.weitere) { kat.weitere = kat.weitere.filter(a => a !== kat.abt); if (!kat.weitere.length) delete kat.weitere; }
  delete kat.neu;
}

// Abhaken: Eintrag verschwindet; die letzten MAX_ABGEHAKT bleiben zum Zurückholen, ältere werden verworfen
let uhr = 0;
export function abhaken(liste, id) {
  const e = liste.eintraege.find(x => x.id === id);
  if (!e || e.erledigt) return null;
  e.erledigt = Date.now() * 1000 + (uhr++ % 1000);
  // Was noch in den Vorrat soll („rotieren“), zählt nicht mit und wird nie verworfen
  const erledigte = liste.eintraege.filter(x => x.erledigt && !x.rotieren).sort((a, b) => b.erledigt - a.erledigt);
  for (const alt of erledigte.slice(MAX_ABGEHAKT)) liste.eintraege.splice(liste.eintraege.indexOf(alt), 1);
  return e;
}
export function rueckgaengig(liste, id) {
  const e = liste.eintraege.find(x => x.id === id && x.erledigt);
  if (e) { e.erledigt = null; delete e.rotieren; }
  return e ?? null;
}
// Gerade abgehakte Einträge, die noch ein paar Sekunden mit grünem Haken stehen bleiben (nur Anzeige; gespeichert sind sie schon als erledigt)
export const halten = new Set();
export const zuletztAbgehakt = liste => liste.eintraege.filter(e => e.erledigt && !e.rotieren && !halten.has(e.id)).sort((a, b) => b.erledigt - a.erledigt).slice(0, MAX_ABGEHAKT);
// Gekauft und noch in den Vorrat zu tauschen, der zuerst abgehakte oben
export const zumRotieren = liste => liste.eintraege.filter(e => e.erledigt && e.rotieren && !halten.has(e.id)).sort((a, b) => a.erledigt - b.erledigt);
// Offene Einträge; die Einträge eines archivierten Blocks zählen nicht mit
export const offene = liste => liste.eintraege.filter(e => (!e.erledigt || halten.has(e.id)) && blockSichtbar(liste, e.block));

// ---------- Vor dem Einkauf ----------

// Offene Tiefkühlartikel einer Liste (für den Hinweis „Kühlbox mitnehmen“): Abteilung „Tiefkühlware“ (auch eine eigene, die so
// heißt) oder „TK“ bzw. „Tiefkühl…“ im Namen
const KALT = /\btk\b|tiefkuehl|gefrier|\bfrozen\b|freezer/;
export function tiefkuehlArtikel(z, liste) {
  const kalt = new Set(['tiefkuehl', ...abteilungenListe(z).filter(a => KALT.test(normalform(a.name))).map(a => a.id)]);
  return offene(liste).filter(e => !e.erledigt && (kalt.has(abtDesEintrags(z, e)) || KALT.test(normalform(e.name))));
}
// Offene Einträge mit „vorher prüfen“ (haben wir noch genug?). Die Markierung steht nur am Eintrag, nie in der Vorgabenliste.
export const zuPruefen = liste => offene(liste).filter(e => e.pruefen && !e.erledigt);
// Notizen der Gruppe und aller Gruppen darüber, oberste zuerst
export const gruppenNotizen = (liste, blockId) => (blockId ? blockKette(liste, blockId).map(b => b.notiz).filter(Boolean) : []);

// ---------- Ansichten ----------

// Nach Block: Baum. Wurzel = Einträge ohne Block (ohne Überschrift), darunter die Blöcke mit ihren Untergruppen.
// Jeder Knoten: { block, eintraege (direkt), kinder, summe (offene Einträge samt Untergruppen) }
export function nachBlock(liste) {
  const o = offene(liste);
  const knoten = (block) => {
    const kinder = liste.bloecke.filter(b => (b.eltern ?? null) === (block?.id ?? null) && !b.archiviert).map(knoten);
    const eintraege = o.filter(e => (e.block ?? null) === (block?.id ?? null));
    return { block, eintraege, kinder, summe: eintraege.length + kinder.reduce((a, k) => a + k.summe, 0) };
  };
  return knoten(null);
}

// Rundgang: Abteilungen in der Reihenfolge des Ladens (bzw. der Abteilungen der Listenart); Unbekanntes unter „sonstiges“ am Ende
// ---------- Abteilungen: Standard oder eigene Liste ----------
// Ohne Änderung gelten die festen Abteilungen (SUPERMARKT, BAUMARKT, APOTHEKE, „sonstiges“) mit den Namen aus den Texten.
// Sobald jemand umbenennt, etwas hinzufügt oder löscht, steht die ganze Liste in z.abtListe: [{ id, name, bau, arten }]
// (arten = Ladenarten; bau bleibt für ältere App-Stände mitgeschrieben). „sonstiges“ gibt es immer und gilt in jeder Art.
const STANDARD_LISTE = [...SUPERMARKT, ...BAUMARKT, ...APOTHEKE].map(id => ({ id, bau: BAUMARKT.includes(id), arten: [...STANDARD_ARTEN[id]] })).concat([{ id: 'sonstiges', bau: false, arten: ['supermarkt'] }]);
// Ladenarten einer Abteilung: gespeicherte, sonst die Standardwerte bzw. aus dem alten Kennzeichen „bau“ abgeleitet
export const artenVon = a => (a.arten?.length ? a.arten : STANDARD_ARTEN[a.id] ?? (a.bau ? ['baumarkt'] : ['supermarkt']));
export const abteilungenListe = z => {
  if (!z.abtListe) return STANDARD_LISTE.map(a => ({ ...a, arten: [...a.arten] }));
  const l = z.abtListe.map(a => ({ ...a, arten: artenVon(a) }));
  if (!z.abtListe.some(a => a.arten?.length)) { // gespeicherte Liste aus der Zeit vor den Ladenarten: die Apotheken-Abteilungen einmal ergänzen
    for (const id of APOTHEKE) if (!l.some(a => a.id === id)) { const i = l.findIndex(a => a.id === 'sonstiges'); l.splice(i < 0 ? l.length : i, 0, { id, bau: false, arten: [...STANDARD_ARTEN[id]] }); }
  }
  return l;
};
export const abtIds = z => abteilungenListe(z).map(a => a.id);
// Abteilungen einer Ladenart in der Reihenfolge der Abteilungsliste („sonstiges“ gehört zu jeder Art, steht aber hier nicht dabei)
export const abtVonArt = (z, art) => abteilungenListe(z).filter(a => a.id !== 'sonstiges' && a.arten.includes(art)).map(a => a.id);
export const abtSuper = z => abtVonArt(z, 'supermarkt');
export const abtBau = z => abtVonArt(z, 'baumarkt');
export const neueAbteilungId = () => 'x' + neueId();
export function setzeAbteilungenListe(z, liste) {
  const neu = liste.filter(a => a?.id && String(a.name ?? '').trim()).map(a => {
    const arten = artenVon(a);
    return { id: a.id, name: String(a.name).trim(), bau: arten.includes('baumarkt') && !arten.includes('supermarkt'), arten: [...arten] };
  });
  if (!neu.some(a => a.id === 'sonstiges')) neu.push({ id: 'sonstiges', name: 'Sonstiges', bau: false, arten: ['supermarkt'] });
  z.abtListe = neu;
}
// Neue Abteilung vor „Sonstiges“ anlegen und ihre Kennung zurückgeben (namen = Anzeigenamen der bestehenden Abteilungen: id → Name)
export function neueAbteilung(z, name, arten, namen = {}) {
  const n = String(name ?? '').trim();
  if (!n) return null;
  const al = abteilungenListe(z).map(a => ({ ...a, name: namen[a.id] ?? a.name }));
  const neu = { id: neueAbteilungId(), name: n, arten: arten?.length ? [...arten] : ['supermarkt'] };
  al.splice(Math.max(0, al.findIndex(x => x.id === 'sonstiges')), 0, neu);
  setzeAbteilungenListe(z, al.map(a => ({ ...a, name: a.name ?? n })));
  return neu.id;
}
// Wie viele Einträge auf Listen und Vorgaben gehören zu dieser Abteilung? (für die Rückfrage beim Löschen)
export function abteilungNutzung(z, id) {
  let eintraege = 0;
  for (const l of z.listen) if (l.schema !== 'einfach') for (const e of l.eintraege) if (abtDesEintrags(z, e) === id) eintraege++;
  const vorgaben = Object.values(z.katalog).filter(v => v.abt === id).length;
  return { eintraege, vorgaben };
}
// Abteilung löschen und dabei festlegen, was mit ihren Einträgen passiert: 'verschieben' (in „ziel“), 'keine' (abteilungsfrei stehen lassen)
// oder 'loeschen' (Produkte der Abteilung aus der Vorgabenliste und ihre Einträge von allen Listen entfernen)
export function loescheAbteilungMit(z, id, modus = 'keine', ziel = null) {
  if (id === 'sonstiges' || !abtIds(z).includes(id)) return false;
  if (modus === 'loeschen') {
    for (const l of z.listen) if (l.schema !== 'einfach') l.eintraege = l.eintraege.filter(e => abtDesEintrags(z, e) !== id);
    for (const [k, v] of Object.entries(z.katalog)) {
      if (v.abt !== id) continue;
      const rest = (v.weitere ?? []).filter(a => a !== id);
      if (rest.length) { v.abt = rest[0]; if (rest.length > 1) v.weitere = rest.slice(1); else delete v.weitere; } else delete z.katalog[k];
    }
    return loescheAbteilung(z, id, null);
  }
  return loescheAbteilung(z, id, modus === 'verschieben' ? ziel || 'sonstiges' : null);
}
// Abteilung löschen: ihre Produkte (Vorgabenliste) wandern in die Abteilung „ziel“ (oder haben danach keine); „sonstiges“ bleibt
export function loescheAbteilung(z, id, ziel = 'sonstiges') {
  if (id === 'sonstiges' || !abtIds(z).includes(id)) return false;
  const nach = ziel && ziel !== id && abtIds(z).includes(ziel) ? ziel : null;
  z.abtListe = abteilungenListe(z).filter(a => a.id !== id);
  for (const v of Object.values(z.katalog)) { if (v.abt === id) v.abt = nach; if (v.weitere) v.weitere = v.weitere.filter(a => a !== id); }
  for (const l of z.listen) for (const e of l.eintraege) if (e.abt === id) { if (nach) e.abt = nach; else delete e.abt; }
  for (const l of z.laeden) l.reihenfolge = l.reihenfolge.filter(a => a !== id);
  return true;
}

// Reihenfolge der Abteilungen im Rundgang: zuerst die der Listenart (beim Supermarkt in der Reihenfolge des gewählten Ladens), danach alle anderen,
// damit kein Eintrag verloren geht
export function reihenfolgeFuer(z, liste) {
  const art = artVon(liste);
  const eigene = abtVonArt(z, art);
  const alle = abtIds(z).filter(a => a !== 'sonstiges');
  let reihe = eigene;
  if (art === 'supermarkt') {
    const laden = z.laeden.find(l => l.id === z.laden) ?? z.laeden[0];
    reihe = [...laden.reihenfolge.filter(a => eigene.includes(a)), ...eigene.filter(a => !laden.reihenfolge.includes(a))];
  }
  return [...reihe, ...alle.filter(a => !reihe.includes(a))];
}
export function rundgang(z, liste) {
  const reihe = reihenfolgeFuer(z, liste);
  const o = offene(liste);
  const gruppen = new Map();
  for (const e of o) {
    let abt = abtDesEintrags(z, e);
    if (!abt || !abtIds(z).includes(abt)) abt = 'sonstiges';
    if (!gruppen.has(abt)) gruppen.set(abt, []);
    gruppen.get(abt).push(e);
  }
  const ergebnis = [];
  for (const abt of [...reihe, 'sonstiges']) {
    if (!gruppen.has(abt)) continue;
    ergebnis.push({ abt, eintraege: gruppen.get(abt).sort((a, b) => normalform(a.name).localeCompare(normalform(b.name)) || (a.block ?? '').localeCompare(b.block ?? '')) });
  }
  return ergebnis;
}

// Suche über alle Blöcke einer Liste (Käsetheke)
export const sucheInListe = (liste, text) => {
  const k = normalform(text);
  return k ? offene(liste).filter(e => normalform(e.name).includes(k)) : offene(liste);
};

// ---------- Verschieben (Ziehen) ----------

// Einen Eintrag in eine andere Liste und/oder Gruppe legen und an eine Stelle setzen: vor den Eintrag „vorId“, sonst ans Ende.
// Gibt zurück, wie es vorher war (für „Rückgängig“: dieselbe Funktion nochmal mit diesen Werten), oder null.
// Die Reihenfolge steckt in der Zeitmarke „ts“ der Einträge (die Datenbank sortiert danach): sie wird zwischen die Nachbarn gesetzt.
export function verschiebeEintrag(z, eintragId, zielListeId, zielBlock = null, vorId = null) {
  const quelle = z.listen.find(l => l.eintraege.some(e => e.id === eintragId));
  const ziel = findeListe(z, zielListeId);
  if (!quelle || !ziel) return null;
  const e = quelle.eintraege.find(x => x.id === eintragId);
  const qi = quelle.eintraege.indexOf(e);
  const alt = { listeId: quelle.id, block: e.block ?? null, vorId: quelle.eintraege[qi + 1]?.id ?? null };
  if (zielBlock && !ziel.bloecke.some(b => b.id === zielBlock)) zielBlock = null; // Gruppen gibt es nur in der eigenen Liste
  quelle.eintraege.splice(qi, 1);
  e.block = zielBlock ?? null;
  let i = vorId && vorId !== eintragId ? ziel.eintraege.findIndex(x => x.id === vorId) : -1;
  if (i < 0) i = ziel.eintraege.length;
  ziel.eintraege.splice(i, 0, e);
  setzeTsZwischen(ziel.eintraege, i);
  return alt;
}

// Einen gerade angelegten Eintrag an den Anfang seiner Gruppe setzen (angelegt wird er am Ende). Seine Zeitmarke liegt kurz vor
// der des bisher ersten: So wird nur er gespeichert. Die Reihenfolge zählt ohnehin nur innerhalb einer Gruppe.
export function anDenAnfang(liste, e) {
  const erster = liste.eintraege.find(x => x !== e && (!x.erledigt || halten.has(x.id)) && (x.block ?? null) === (e.block ?? null));
  if (!erster) return;
  liste.eintraege.splice(liste.eintraege.indexOf(e), 1);
  liste.eintraege.splice(liste.eintraege.indexOf(erster), 0, e);
  if (typeof erster.ts === 'number') e.ts = erster.ts - 1000; else delete e.ts;
}

// Die Reihenfolge steckt in „ts“: das Element an Stelle i bekommt eine Zeitmarke zwischen seinen Nachbarn;
// geht das nicht (zu eng, fehlende Marken), wird die ganze Reihe in der gezeigten Reihenfolge neu durchgezählt.
function setzeTsZwischen(reihe, i) {
  const e = reihe[i];
  const vor = reihe[i - 1]?.ts, nach = reihe[i + 1]?.ts;
  const zahl = v => typeof v === 'number';
  if (!reihe.some(x => x !== e && !zahl(x.ts))) {
    if (zahl(vor) && zahl(nach) && nach - vor > 2) e.ts = Math.floor((vor + nach) / 2);
    else if (!zahl(vor) && zahl(nach)) e.ts = nach - 1000;
    else if (zahl(vor) && !zahl(nach)) e.ts = vor + 1000;
    else if (!zahl(vor) && !zahl(nach)) e.ts = Date.now() * 1000;
    else delete e.ts; // zu eng: unten alles neu durchzählen
  } else delete e.ts;
  if (!zahl(e.ts)) {
    const basis = Date.now() * 1000;
    reihe.forEach((x, n) => { x.ts = basis + n * 1000; });
  }
}

// Liste im Reiter-Streifen verschieben: vor die Liste „vorId“, sonst ans Ende
export function verschiebeListe(z, listeId, vorId = null) {
  const l = findeListe(z, listeId);
  if (!l || vorId === listeId) return null;
  const alt = z.listen[z.listen.indexOf(l) + 1]?.id ?? null;
  z.listen.splice(z.listen.indexOf(l), 1);
  let i = vorId ? z.listen.findIndex(x => x.id === vorId) : -1;
  if (i < 0) i = z.listen.length;
  z.listen.splice(i, 0, l);
  setzeTsZwischen(z.listen, i);
  return { vorId: alt };
}

// ---------- Archiv ----------

// Archivieren: ein Block nimmt seine Untergruppen mit (sie werden mit ausgeblendet)
export function archiviere(liste, blockId) {
  if (blockId) { const b = liste.bloecke.find(x => x.id === blockId); if (b) b.archiviert = true; return; }
  liste.archiviert = true;
}
export function stelleWiederHer(z, listeId, blockId) {
  const l = findeListe(z, listeId);
  if (!l) return;
  if (blockId) { const b = l.bloecke.find(x => x.id === blockId); if (b) b.archiviert = false; } else l.archiviert = false;
}
export function loescheEndgueltig(z, listeId, blockId) {
  const l = findeListe(z, listeId);
  if (!l) return;
  if (blockId) {
    const weg = new Set([blockId, ...nachkommen(l, blockId)]);
    l.bloecke = l.bloecke.filter(b => !weg.has(b.id));
    l.eintraege = l.eintraege.filter(e => !weg.has(e.block));
  } else z.listen = z.listen.filter(x => x.id !== listeId);
  if (z.aktiv === listeId) z.aktiv = aktiveListen(z)[0]?.id ?? null;
}

// ---------- Vorgabenliste ein-/ausspielen ----------

export const katalogListe = z => Object.values(z.katalog).map(({ name, abt, menge, auch }) => ({ name, abt, menge: menge || undefined, auch: auch?.length ? auch : undefined })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
// Ergänzt die Vorgabenliste; Vorhandenes bleibt, nur eine fehlende Abteilung wird nachgetragen
export function importiereKatalog(z, liste) {
  let neu = 0, ergaenzt = 0;
  for (const x of Array.isArray(liste) ? liste : []) {
    if (!x?.name) continue;
    const k = katalogSchluessel(z.katalog, x.name);
    if (!k) continue;
    const abt = abtIds(z).includes(x.abt) ? x.abt : null;
    if (!z.katalog[k]) { const auch = saubereNamen(x.auch, x.name); z.katalog[k] = { name: String(x.name).trim(), abt, menge: x.menge ?? '', n: 0, ...(auch.length ? { auch } : {}) }; neu++; }
    else if (!z.katalog[k].abt && abt) { z.katalog[k].abt = abt; delete z.katalog[k].neu; ergaenzt++; }
  }
  return { neu, ergaenzt };
}
// Ganze Einkaufslisten (z. B. die aktuelle Liste aus Keep) einspielen: { listen:[{ name, farbe?, schema?, bloecke?, eintraege:[{ name, menge?, notiz?, block? }] }] }
export function importiereListen(z, daten) {
  let eintraege = 0;
  for (const dl of daten?.listen ?? []) {
    let l = aktiveListen(z).find(x => normalform(x.name) === normalform(dl.name));
    l ??= neueListe(z, { name: dl.name, farbe: dl.farbe, schema: dl.schema });
    for (const e of dl.eintraege ?? []) {
      let b = null; // Block als Name oder als Pfad [Weihnachten, Fondue]
      for (const teil of [].concat(e.block ?? [])) b = neuerBlock(l, teil, b?.id ?? null);
      const r = fuegeHinzu(z, l, e.name, b?.id ?? null);
      if (r.art === 'neu') { eintraege++; if (e.notiz) r.eintrag.notiz = e.notiz; if (e.menge) r.eintrag.menge = e.menge; }
    }
  }
  return { eintraege };
}

// Eingerückten Text (so wie man ihn in Notiz-Apps schreibt) in Einträge mit Gruppenpfad zerlegen:
//   Für Weihnachten        ← Zeile mit tiefer eingerückten Zeilen darunter = Gruppe (ein „Für “ davor entfällt)
//     Milch 6 ltr          ← Eintrag in „Weihnachten“
//     Für Fondue           ← Untergruppe
//       Spiritus           ← Eintrag in „Weihnachten › Fondue“
// → [{ name: 'Milch 6 ltr', block: ['Weihnachten'] }, { name: 'Spiritus', block: ['Weihnachten', 'Fondue'] }, …]
export function parseEingerueckt(text) {
  const zeilen = String(text ?? '').replace(/\t/g, '    ').split(/\r?\n/)
    .map(z => ({ tief: z.match(/^ */)[0].length, text: z.trim() })).filter(z => z.text);
  const ergebnis = [];
  const stapel = [];
  zeilen.forEach((z, i) => {
    while (stapel.length && stapel[stapel.length - 1].tief >= z.tief) stapel.pop();
    if (zeilen[i + 1] && zeilen[i + 1].tief > z.tief) stapel.push({ tief: z.tief, name: z.text.replace(/^(für|for)\s+/i, '').replace(/\s*:$/, '') });
    else ergebnis.push({ name: z.text, block: stapel.map(s => s.name) });
  });
  return ergebnis;
}
