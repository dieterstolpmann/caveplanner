// Kern des Müllkalenders: Termine einlesen, sortieren, was ist sichtbar, was ist zu tun. Ohne Oberfläche und ohne Speicher.
//
// Termin:  { d: 'JJJJ-MM-TT', s: Sorte }
// Haken je Termin (Schlüssel „d_s“):  { raus?: {von, am}, rein?: {von, am}, nicht?: {von, am} }
// Datumsangaben sind immer Text „JJJJ-MM-TT“ (Ortszeit), gerechnet wird in UTC – so verrutscht nichts um einen Tag.

export const SORTEN = ['restmuell', 'papier', 'glas', 'gelb', 'bio', 'schrott', 'schadstoff'];
export const MIT_HAKEN = new Set(['restmuell', 'papier', 'glas', 'gelb', 'bio']); // die anderen sind nur Termine
export const RUECKBLICK = 5; // so viele Tage bleibt Vergangenes sichtbar
export const RAUS_AB = 3; // frühestens so viele Tage vor der Leerung darf rausgestellt werden (so weit reichen auch die Karten)
export const FERTIG_BIS = 1; // so viele Tage bleibt Erledigtes noch stehen: nach „Reingeholt“ bzw. bei „Nicht nötig“ nach dem Termin
export const INKLUSIVE = 6; // Restmüll-Leerungen je Jahr, die im Preis stecken (im Menü änderbar)

export const schluessel = t => t.d + '_' + t.s;

export function plusTage(iso, n) {
  const [j, m, t] = iso.split('-').map(Number);
  return new Date(Date.UTC(j, m - 1, t + n)).toISOString().slice(0, 10);
}

const ordne = liste => [...liste].sort((a, b) => a.d.localeCompare(b.d) || SORTEN.indexOf(a.s) - SORTEN.indexOf(b.s));

export const rausAb = d => plusTage(d, -RAUS_AB);
export const darfRaus = (d, heute) => heute >= rausAb(d);
export const darfRein = (d, heute) => heute >= d; // frühestens am Tag der Leerung

// Wie oft stand die Restmülltonne in diesem Jahr draußen? Gezählt nach dem Abholtag, aus den Haken (überleben jeden Import).
export const restLeerungen = (haken, jahr) =>
  Object.entries(haken).filter(([k, h]) => k.startsWith(jahr + '-') && k.endsWith('_restmuell') && h.raus).length;

// ---------- CSV des Abfuhrbetriebs: eine Spalte je Sorte, „;“, Datum TT.MM.JJJJ, Spalten unterschiedlich lang ----------

const SPALTEN = [
  [/rest|general|residual/i, 'restmuell'], [/papier|pappe|paper|cardboard/i, 'papier'], [/glas/i, 'glas'], [/gelb|yellow|packaging|plastic|recycl/i, 'gelb'], [/bio|organic|garden|food/i, 'bio'],
  [/schrott|scrap|metal/i, 'schrott'], [/schadstoff|hazard/i, 'schadstoff'],
];

function isoDatum(text) {
  const m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(text);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return plusTage(iso, 0) === iso ? iso : null; // 31.02. gibt es nicht
}

// Ergebnis: { termine, unbekannt: [Spaltennamen], falsch: [Zellen] }
export function leseTermine(text) {
  const zeilen = String(text).replace(/^﻿/, '').split(/\r?\n/).filter(z => z.trim());
  const kopf = (zeilen.shift() ?? '').split(';').map(x => x.trim());
  const sorten = kopf.map(name => SPALTEN.find(([muster]) => muster.test(name))?.[1] ?? null);
  const unbekannt = kopf.filter((name, i) => name && !sorten[i]);
  const gesehen = new Map();
  const falsch = [];
  for (const zeile of zeilen) {
    zeile.split(';').forEach((zelle, i) => {
      const wert = zelle.trim();
      if (!wert || !sorten[i]) return;
      const d = isoDatum(wert);
      if (!d) falsch.push(wert);
      else gesehen.set(d + '_' + sorten[i], { d, s: sorten[i] });
    });
  }
  return { termine: ordne(gesehen.values()), unbekannt, falsch };
}

// Ein neuer Import ersetzt nur den Zeitraum, den er selbst abdeckt; Älteres und Späteres bleibt.
export function mischeTermine(alt, neu) {
  if (!neu.length) return ordne(alt);
  const von = neu[0].d;
  const bis = neu[neu.length - 1].d;
  return ordne([...alt.filter(t => t.d < von || t.d > bis), ...neu]);
}

// ---------- Anzeige ----------

// „raus, aber noch nicht rein“ bleibt stehen, egal wie alt
const haengt = (t, h) => MIT_HAKEN.has(t.s) && !!h?.raus && !h.rein;
// Erledigtes verschwindet: reingeholt am Ende des Tages nach dem Abhaken, „nicht nötig“ am Ende des Tages nach dem Termin
const erledigtAm = (t, h) => h?.rein ? h.rein.am.slice(0, 10) : h?.nicht && !h.raus ? t.d : null;

export function aufteilen(termine, haken, heute) {
  const ab = plusTage(heute, -RUECKBLICK);
  const bis = plusTage(heute, RAUS_AB);
  const aktuell = [];
  const spaeter = [];
  for (const t of ordne(termine)) {
    const h = haken[schluessel(t)];
    if (t.d > bis && !(h?.raus || h?.nicht)) spaeter.push(t); // ein schon gesetzter Haken bleibt erreichbar
    else if (erledigtAm(t, h) ? heute <= plusTage(erledigtAm(t, h), FERTIG_BIS) : t.d >= ab || haengt(t, h)) aktuell.push(t);
  }
  return { aktuell, spaeter };
}

// Was ist jetzt zu tun? art: 'raus' | 'rein' | 'info'; wann: 'heute' | 'morgen' | 'frueher'
export function hinweise(termine, haken, heute) {
  const morgen = plusTage(heute, 1);
  const liste = [];
  for (const t of ordne(termine)) {
    const h = haken[schluessel(t)];
    const wann = t.d === heute ? 'heute' : t.d === morgen ? 'morgen' : 'frueher';
    if (haengt(t, h) && t.d <= heute) liste.push({ t, art: 'rein', wann });
    else if (wann === 'frueher') continue;
    else if (!MIT_HAKEN.has(t.s)) liste.push({ t, art: 'info', wann });
    else if (!h?.raus && !h?.nicht) liste.push({ t, art: 'raus', wann });
  }
  return liste;
}

// Stand des Zählers: eine im Menü eingestellte Korrektur je Jahr („vorlauf“, z. B. Leerungen vor dem Start der App)
// plus die abgehakten Leerungen. Die Korrektur darf negativ sein, der Stand nie.
export const zaehlerStand = (daten, jahr) => Math.max(0, (daten.vorlauf?.[jahr] ?? 0) + restLeerungen(daten.haken, jahr));
