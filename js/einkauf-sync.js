// Übersetzt den Einkaufszustand Z (siehe einkauf.js) in einzelne Datenbank-Dokumente und zurück – ohne Firebase, damit sich das testen lässt.
//
// Warum einzelne Dokumente? Wenn drei Personen gleichzeitig einkaufen, dürfen sich ihre Änderungen nicht gegenseitig überschreiben.
//   einkaufListen/{id}     eine Liste samt ihren Gruppen („bloecke“): name, farbe, schema, privat, besitzer, archiviert, ts
//   einkaufEintraege/{id}  ein Eintrag mit „liste“ (Kennung der Liste) und „ts“ (Reihenfolge)
//   meta/einkauf           { katalog: { Normalform: {name, abt, menge, n} }, laeden: [...], abtListe: [{id, name, bau}] }  (gemeinsame Vorgabenliste, Läden und – nur wenn geändert – die Abteilungen)
// Nur auf dem Gerät bleiben: aktive Liste, gewählter Laden, Ansicht je Liste (localStorage, siehe geraetSichern).
//
// Ablauf beim Speichern: Die Oberfläche ändert Z wie gehabt, danach vergleicht momentaufnahme()/unterschied() mit dem letzten bekannten
// Stand der Datenbank und schickt nur die geänderten Dokumente.
import { leererZustand, sichtbarFuer } from './einkauf.js';

const GERAET_KEY = 'cave.einkauf.geraet';
const sauber = o => JSON.parse(JSON.stringify(o)); // Firestore mag kein „undefined“

// Schlüssel sortiert ausgeben, damit gleicher Inhalt immer gleich aussieht (die Reihenfolge der Felder ist beliebig)
export const stabil = v => JSON.stringify(v, (k, w) => (w && typeof w === 'object' && !Array.isArray(w)
  ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : w));

// ---------- Reihenfolge ----------

let zaehler = 0;
export const neuTs = () => Date.now() * 1000 + (zaehler++ % 1000);
// Listen und Einträge ohne Zeitmarke bekommen eine, damit die Reihenfolge auf allen Geräten gleich bleibt
export function vergibTs(z) {
  for (const l of z.listen) {
    l.ts ??= neuTs();
    for (const e of l.eintraege) e.ts ??= neuTs();
  }
}

// ---------- Nur dieses Gerät ----------

export function geraetLesen() {
  try { return JSON.parse(globalThis.localStorage?.getItem(GERAET_KEY)) ?? {}; } catch { return {}; }
}
export function geraetSichern(z) {
  const g = { aktiv: z.aktiv ?? null, laden: z.laden ?? null, ansichten: {} };
  for (const l of z.listen) if (l.ansicht) g.ansichten[l.id] = l.ansicht;
  try { globalThis.localStorage?.setItem(GERAET_KEY, JSON.stringify(g)); } catch { /* Speicher voll */ }
  return g;
}

// ---------- Zerlegen und Zusammenbauen ----------

// Alle Dokumente, die zu Z gehören: Schlüssel → Inhalt. Schlüssel: l/<id>, e/<id>, k/<Normalform>, laeden, abtListe
export function momentaufnahme(z) {
  const m = new Map();
  const ein = (k, daten) => m.set(k, { daten, s: stabil(daten) });
  for (const l of z.listen) {
    const { eintraege, ansicht, ...rest } = l;
    ein('l/' + l.id, sauber(rest));
    for (const e of eintraege) ein('e/' + e.id, sauber({ ...e, liste: l.id }));
  }
  for (const [k, v] of Object.entries(z.katalog)) ein('k/' + k, sauber(v));
  ein('laeden', sauber(z.laeden));
  if (z.abtListe) ein('abtListe', sauber(z.abtListe));
  return m;
}

// Was ist neu oder geändert (daten), was ist weg (weg: true)?
export function unterschied(alt, neu) {
  const ops = [];
  for (const [k, v] of neu) {
    const vorher = alt.get(k);
    if (vorher?.s === v.s) continue;
    const op = { k, daten: v.daten };
    // Vorgaben werden in der Datenbank zusammengeführt („merge“): was weggefallen ist, muss ausdrücklich gelöscht werden
    const fehlt = k.startsWith('k/') && vorher ? Object.keys(vorher.daten).filter(f => !(f in v.daten)) : [];
    if (fehlt.length) op.fehlt = fehlt;
    ops.push(op);
  }
  for (const k of alt.keys()) if (!neu.has(k)) ops.push({ k, weg: true });
  return ops;
}

// Z aus den Dokumenten der Datenbank bauen. ich = E-Mail-Adresse dieses Kontos (für „privat“).
export function baueZ({ listen = [], eintraege = [], meta = null }, geraet = {}, ich = '') {
  const nachListe = new Map();
  for (const e of eintraege) {
    const { liste, ...rest } = e;
    if (!nachListe.has(liste)) nachListe.set(liste, []);
    nachListe.get(liste).push(rest);
  }
  const reihe = (a, b) => (a.ts ?? 0) - (b.ts ?? 0) || String(a.id).localeCompare(String(b.id));
  const laeden = meta?.laeden?.length ? sauber(meta.laeden) : leererZustand().laeden;
  const z = {
    v: 1, ich,
    listen: [...listen].sort(reihe).map(l => ({
      bloecke: [], archiviert: false, privat: false, ...sauber(l),
      eintraege: (nachListe.get(l.id) ?? []).sort(reihe).map(sauber),
      ...(geraet.ansichten?.[l.id] ? { ansicht: geraet.ansichten[l.id] } : {}),
    })),
    katalog: sauber(meta?.katalog ?? {}),
    laeden,
    ...(meta?.abtListe?.length ? { abtListe: sauber(meta.abtListe) } : {}),
    laden: laeden.some(l => l.id === geraet.laden) ? geraet.laden : laeden[0].id,
    aktiv: null,
  };
  const frei = z.listen.filter(l => !l.archiviert && sichtbarFuer(z, l));
  z.aktiv = frei.some(l => l.id === geraet.aktiv) ? geraet.aktiv : frei[0]?.id ?? null;
  return z;
}
