// Kern des Notvorrats: Soll-Liste, Bestand in Chargen (je Einkauf eine), Haltbarkeit, Listen-Import. Ohne Oberfläche und ohne Speicher.
//
// Artikel: { id, nr (Reihenfolge), gruppe, name, soll, einheit, notiz, ohneKochen,
//            packung: übliche Packungsgröße in g oder ml | null, packEh: 'g' | 'ml' | null,
//            vorgabe: Schlüssel in der Vorgabenliste der Einkaufsliste („heißt dort …“) | null,
//            chargen: { [id]: { menge, mhd: 'JJJJ-MM-TT'|null, ort, groesse?: Packungsgröße in g/ml, wenn nicht die übliche } } }

import { normalform, katalogSchluessel } from './einkauf.js';

export const BALD_TAGE = 60; // so viele Tage vor Ablauf steht etwas unter „Bald verbrauchen“

export const norm = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
export const runde = n => Math.round(n * 100) / 100;

// „1,5“ → 1.5; alles andere (leer, negativ, Text) → null
export function zahl(text) {
  const s = String(text ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return runde(Number(s));
}

const zwei = n => String(n).padStart(2, '0');
const letzterTag = (j, m) => new Date(Date.UTC(j, m, 0)).getUTCDate();

// Haltbarkeits-Eingabe: „12-27“, „12-2027“ und „1227“ = Ende Dezember 2027, „2027“ (nur das Jahr) = Ende 2027,
// „15032027“ oder „15.3.27“ = genauer Tag.
// Ergebnis: 'JJJJ-MM-TT'; null = nichts eingegeben (ohne Datum); undefined = nicht verstanden
export function leseDatum(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  if (/^20\d\d$/.test(s)) return `${s}-12-31`; // nur das Jahr (kein gültiger Monat+Jahr, da Monat 20): läuft zum Jahresende ab
  let teile = s.split(/[.,/\- ]+/).filter(Boolean);
  if (teile.some(x => !/^\d+$/.test(x))) return undefined;
  if (teile.length === 1) {
    const z = teile[0];
    if (z.length === 4) teile = [z.slice(0, 2), z.slice(2)];
    else if (z.length === 6 && z.slice(2, 4) === '20') teile = [z.slice(0, 2), z.slice(2)];
    else if (z.length === 6 || z.length === 8) teile = [z.slice(0, 2), z.slice(2, 4), z.slice(4)];
    else return undefined;
  }
  if (teile.length === 3 && teile[0].length === 4) teile = teile.reverse(); // JJJJ-MM-TT
  if (teile.length < 2 || teile.length > 3) return undefined;
  const jText = teile.at(-1);
  if (jText.length !== 2 && jText.length !== 4) return undefined;
  const j = jText.length === 2 ? 2000 + Number(jText) : Number(jText);
  const m = Number(teile.at(-2));
  if (j < 2000 || j > 2099 || m < 1 || m > 12) return undefined;
  const t = teile.length === 3 ? Number(teile[0]) : letzterTag(j, m);
  if (t < 1 || t > letzterTag(j, m)) return undefined;
  return `${j}-${zwei(m)}-${zwei(t)}`;
}

// Nur Monat und Jahr („12-2027“) zeigen, wenn es der Monatsletzte ist (so wird „Ende Monat“ gespeichert)
export function datumKurz(mhd) {
  const [j, m, t] = mhd.split('-').map(Number);
  return t === letzterTag(j, m) ? `${zwei(m)}-${j}` : `${zwei(t)}.${zwei(m)}.${j}`;
}

// Chargen als Liste, die zuerst ablaufende vorn, ohne Datum hinten
export const chargen = a => Object.entries(a.chargen ?? {}).map(([id, c]) => ({ id, ...c }))
  .sort((x, y) => (x.mhd ?? '9999').localeCompare(y.mhd ?? '9999'));
// Wie viele „übliche Packungen“ eine Zeile zählt: 1 Pack à 1 kg bei üblichen 500 g zählt doppelt
export const faktor = (a, c) => (c.groesse && a.packung ? c.groesse / a.packung : 1);
export const ist = a => runde(chargen(a).reduce((s, c) => s + c.menge * faktor(a, c), 0));

// Packungsgröße lesen: „500 g“, „1 kg“, „1,5 l“, „330 ml“. Ergebnis { wert (in g oder ml), eh: 'g' | 'ml' },
// null = nichts eingegeben, undefined = nicht verstanden
export function leseGroesse(text) {
  const s = String(text ?? '').trim().toLowerCase().replace(',', '.');
  if (!s) return null;
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(g|gr|kg|ml|cl|l|liter)$/);
  if (!m) return undefined;
  const n = Number(m[1]);
  const [faktor_, eh] = { g: [1, 'g'], gr: [1, 'g'], kg: [1000, 'g'], ml: [1, 'ml'], cl: [10, 'ml'], l: [1000, 'ml'], liter: [1000, 'ml'] }[m[2]];
  const wert = Math.round(n * faktor_ * 100) / 100;
  return wert > 0 ? { wert, eh } : undefined;
}

// Gegenstück zum Lesen: 500 → „500 g“, 1000 → „1 kg“, 1500 ml → „1,5 l“
export function groesseText(wert, eh) {
  const gross = wert >= 1000;
  const zahlText = n => String(runde(n)).replace('.', ',');
  if (eh === 'ml') return gross ? `${zahlText(wert / 1000)} l` : `${zahlText(wert)} ml`;
  return gross ? `${zahlText(wert / 1000)} kg` : `${zahlText(wert)} g`;
}
export const fehlt = a => runde(Math.max(0, (a.soll ?? 0) - ist(a)));

const worte = text => normalform(text).split(' ').filter(w => w && w !== 'bio' && w !== 'und');
// Artikel, die zu einem Namen auf der Einkaufsliste passen. Ein mit einer Vorgabe verknüpfter Artikel passt nur zu dieser
// („Tomaten“ im Vorrat = „Dosentomaten“: frische Tomaten gehen ihn nichts an). Ohne Verknüpfung zählt der gleiche Name;
// „grob“ (für den kurzen Hinweis) nimmt außerdem Artikel, in deren Name alle Wörter vorkommen.
export function zuName(artikel, katalog, name, { grob = false } = {}) {
  const gesucht = worte(name);
  const key = katalogSchluessel(katalog, name);
  if (!gesucht.length || !key) return [];
  return artikel.filter(a => {
    if (a.vorgabe && katalog[a.vorgabe]) return a.vorgabe === key;
    if (katalogSchluessel(katalog, a.name) === key) return true;
    const da = worte(String(a.name ?? '').replace(/\s(in|im|mit)\s.*$/i, ''));
    if (da.join(' ') === gesucht.join(' ')) return true;
    return grob && gesucht.every(w => da.includes(w));
  });
}

// Davon die mit Bestand (für den Hinweis beim Eintragen): „Thunfisch“ → „Thunfisch in Öl“, „Milch“ → „H-Milch“, aber nicht
// „Salz“ → „Salzstangen“. Was nach „in“, „im“ oder „mit“ steht, ist nur Zutat. „Bio“ und „und“ zählen nicht mit.
export const imVorrat = (artikel, name, katalog = {}) => zuName(artikel, katalog, name, { grob: true }).filter(a => ist(a));

// Stückzahl aus der Menge eines Listeneintrags („4“, „2 Pack“, „500 g“ bei Einheit kg → 0,5); im Zweifel 1
const GEWICHT = { g: ['g', 1], gramm: ['g', 1], kg: ['g', 1000], kilo: ['g', 1000], pfund: ['g', 500], ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], liter: ['ml', 1000] };
export function anzahlAus(text, einheit) {
  const m = String(text ?? '').trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*[x×]?\s*(.*?)\.?$/);
  const n = m ? Number(m[1].replace(',', '.')) : 0;
  if (!n) return 1;
  const von = GEWICHT[m[2]];
  if (!von) return runde(n);
  const zu = GEWICHT[String(einheit ?? '').trim().toLowerCase()];
  return zu && zu[0] === von[0] ? runde(n * von[1] / zu[1]) || 1 : 1;
}

// Wie viele alte Packungen beim Einräumen herausgehören: nur, was über das Soll hinausgeht, und höchstens so viel wie neu
// dazukommt (Fehlt noch etwas, bleibt das Alte drin). Gezählt werden echte Packungen wie in „rotiere“, die ältesten zuerst:
// eine 1-kg-Packung bei üblichen 500 g wiegt dabei doppelt. neuFaktor = Größe der neuen Packung im Verhältnis zur üblichen.
export function altesRaus(a, neu, neuFaktor = 1) {
  let frei = Math.min(neu * neuFaktor, ist(a) + neu * neuFaktor - (a.soll ?? 0));
  let raus = 0;
  for (const c of chargen(a)) {
    const f = faktor(a, c);
    const weg = Math.min(c.menge, f === 1 ? runde(frei) : Math.floor(frei / f + 1e-9));
    if (weg > 0) { raus = runde(raus + weg); frei -= weg * f; }
    if (weg < c.menge) break;
  }
  return raus;
}

// Rotieren: „raus“ Stück aus den ältesten Zeilen nehmen und die neue Zeile dazulegen (gleiches Datum, Ort und Größe wird
// zusammengezählt). Ergebnis: die Änderungen als { [Zeilen-Id]: neue Zeile | null (= Zeile entfällt) }.
export function rotiere(a, raus, zeile, neueZeilenId) {
  const stand = { ...a.chargen };
  const aenderung = {};
  let rest = raus;
  for (const c of chargen(a)) {
    if (rest <= 0) break;
    const weg = Math.min(c.menge, rest);
    rest = runde(rest - weg);
    const bleibt = runde(c.menge - weg);
    if (bleibt > 0) stand[c.id] = aenderung[c.id] = { ...a.chargen[c.id], menge: bleibt };
    else { delete stand[c.id]; aenderung[c.id] = null; }
  }
  if (zeile) {
    const gleich = Object.entries(stand).find(([, c]) => c.mhd === zeile.mhd && c.ort === zeile.ort && (c.groesse ?? null) === (zeile.groesse ?? null));
    if (gleich) aenderung[gleich[0]] = { ...gleich[1], menge: runde(gleich[1].menge + zeile.menge) };
    else aenderung[neueZeilenId] = zeile;
  }
  return aenderung;
}

// Eins entnehmen: immer aus der Zeile, die zuerst abläuft (ohne Datum zuletzt), so rotiert der Vorrat von selbst.
// Ergebnis: { id: Zeilen-Id, vorher: die Zeile wie sie war, charge: neue Zeile | null (= Zeile entfällt) } oder null, wenn nichts da ist.
export function eineEntnehmen(a) {
  const erste = chargen(a)[0];
  if (!erste) return null;
  const vorher = a.chargen[erste.id];
  const rest = runde(vorher.menge - 1);
  return { id: erste.id, vorher, charge: rest > 0 ? { ...vorher, menge: rest } : null };
}

// Lagerort umbenennen (z. B. Tippfehler korrigieren): die nötigen Änderungen an den Zeilen eines Artikels als
// { [Zeilen-Id]: neue Zeile | null (= Zeile entfällt) }. Gleiche Ware mit gleichem Datum am neuen Ort wird zusammengezählt.
export function ortUmbenennen(a, alt, neu) {
  const aenderung = {};
  const bleibt = new Map(); // Datum und Größe → die Zeile, die am neuen Ort übrig bleibt
  const schluessel = c => `${c.mhd ?? ''}|${c.groesse ?? ''}`;
  const eine = c => ({ id: c.id, c: { menge: c.menge, mhd: c.mhd ?? null, ort: neu, ...(c.groesse ? { groesse: c.groesse } : {}) }, geaendert: false });
  for (const c of chargen(a)) if (c.ort === neu) bleibt.set(schluessel(c), eine(c));
  for (const c of chargen(a)) {
    if (c.ort !== alt) continue;
    const z = bleibt.get(schluessel(c));
    if (z) { z.c.menge = runde(z.c.menge + c.menge); z.geaendert = true; aenderung[c.id] = null; } else bleibt.set(schluessel(c), { ...eine(c), geaendert: true });
  }
  for (const z of bleibt.values()) if (z.geaendert) aenderung[z.id] = z.c;
  return aenderung;
}

const plusTage = (datum, n) => new Date(Date.parse(datum + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

// '' = alles gut, 'bald' = in den nächsten Wochen verbrauchen, 'abgelaufen' = Datum liegt zurück
export function zustand(mhd, heute) {
  if (!mhd) return '';
  if (mhd < heute) return 'abgelaufen';
  return mhd <= plusTage(heute, BALD_TAGE) ? 'bald' : '';
}

// Alle Chargen, um die man sich kümmern sollte, die älteste zuerst
export const baldListe = (artikel, heute) => artikel
  .flatMap(a => chargen(a).map(c => ({ a, c, z: zustand(c.mhd, heute) })))
  .filter(x => x.z)
  .sort((x, y) => x.c.mhd.localeCompare(y.c.mhd));

// [[Gruppe, Artikel[]], …] in der Reihenfolge der Liste
export function gruppiert(artikel) {
  const g = new Map();
  for (const a of [...artikel].sort((x, y) => (x.nr ?? 0) - (y.nr ?? 0))) {
    if (!g.has(a.gruppe)) g.set(a.gruppe, []);
    g.get(a.gruppe).push(a);
  }
  return [...g];
}
