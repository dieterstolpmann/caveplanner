// Kern des Notvorrats: Soll-Liste, Bestand in Chargen (je Einkauf eine), Haltbarkeit, Listen-Import. Ohne Oberfläche und ohne Speicher.
//
// Artikel: { id, nr (Reihenfolge), gruppe, name, soll, einheit, notiz, ohneKochen,
//            chargen: { [id]: { menge, mhd: 'JJJJ-MM-TT'|null, ort } } }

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
export const ist = a => runde(chargen(a).reduce((s, c) => s + c.menge, 0));
export const fehlt = a => runde(Math.max(0, (a.soll ?? 0) - ist(a)));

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
  const bleibt = new Map(); // Datum → die Zeile, die am neuen Ort übrig bleibt
  const eine = c => ({ id: c.id, c: { menge: c.menge, mhd: c.mhd ?? null, ort: neu }, geaendert: false });
  for (const c of chargen(a)) if (c.ort === neu) bleibt.set(c.mhd ?? '', eine(c));
  for (const c of chargen(a)) {
    if (c.ort !== alt) continue;
    const z = bleibt.get(c.mhd ?? '');
    if (z) { z.c.menge = runde(z.c.menge + c.menge); z.geaendert = true; aenderung[c.id] = null; } else bleibt.set(c.mhd ?? '', { ...eine(c), geaendert: true });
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

// ---------- Liste importieren ----------

function csvZeilen(text) {
  const s = String(text).replace(/^﻿/, '');
  const kopf = s.slice(0, 2000);
  const trenner = kopf.includes(';') ? ';' : kopf.includes('\t') ? '\t' : ',';
  const zeilen = [[]];
  let feld = '', inQ = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) {
      if (c === '"' && s[i + 1] === '"') { feld += '"'; i++; } else if (c === '"') inQ = false; else feld += c;
    } else if (c === '"' && !feld) inQ = true;
    else if (c === trenner || c === '\n') {
      zeilen.at(-1).push(feld.trim()); feld = '';
      if (c === '\n') zeilen.push([]);
    } else if (c !== '\r') feld += c;
  }
  zeilen.at(-1).push(feld.trim());
  return zeilen;
}

// Spalten: Kategorie, Artikel, Menge, Einheit, Notiz (so auch als CSV aus Google Tabellen). Eine Kopfzeile mit „Artikel“
// wird erkannt, alles davor übergangen; eine leere Kategorie gilt wie die darüber. Doppelte Namen zählen einmal.
export function leseListe(text) {
  let zeilen = csvZeilen(text);
  const kopf = zeilen.findIndex(z => z.some(f => norm(f) === 'artikel'));
  if (kopf >= 0) zeilen = zeilen.slice(kopf + 1);
  let gruppe = '';
  const liste = new Map();
  for (const [g = '', name = '', menge = '', einheit = '', notiz = ''] of zeilen) {
    if (g) gruppe = g.replace(/^\d+\\?\.\s*/, '');
    const soll = zahl(menge);
    if (!name || soll === null || liste.has(norm(name))) continue;
    liste.set(norm(name), { gruppe, name, soll, einheit, notiz });
  }
  return [...liste.values()];
}

// Aus der gelesenen Liste nur das, was noch nicht da ist, als neue Artikel
export function neueArtikel(vorhanden, gelesen, neueId) {
  const da = new Set(vorhanden.map(a => norm(a.name)));
  let nr = Math.max(0, ...vorhanden.map(a => a.nr ?? 0));
  return gelesen.filter(z => !da.has(norm(z.name)))
    .map(z => ({ id: neueId(), nr: ++nr, ...z, ohneKochen: false, chargen: {} }));
}
