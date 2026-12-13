// Import einer Flatastic-CSV-Datei (Menü „Finanzen“ → Export). Kein Zugriff auf Speicher oder Oberfläche.
import { parseBetrag } from './rechnen.js';

// CSV-Text → Liste von Zeilen-Objekten (Schlüssel = Spaltenüberschrift). Erkennt Komma oder Semikolon.
export function parseCsv(text) {
  const t = text.replace(/^﻿/, '');
  const ersteZeile = t.split(/\r?\n/, 1)[0] ?? '';
  const trenner = (ersteZeile.match(/;/g) ?? []).length > (ersteZeile.match(/,/g) ?? []).length ? ';' : ',';
  const zeilen = [];
  let zeile = [];
  let feld = '';
  let inAnfuehrung = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inAnfuehrung) {
      if (c === '"' && t[i + 1] === '"') { feld += '"'; i++; }
      else if (c === '"') inAnfuehrung = false;
      else feld += c;
    } else if (c === '"') inAnfuehrung = true;
    else if (c === trenner) { zeile.push(feld); feld = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      zeile.push(feld); feld = '';
      if (zeile.some(x => x !== '')) zeilen.push(zeile);
      zeile = [];
    } else feld += c;
  }
  zeile.push(feld);
  if (zeile.some(x => x !== '')) zeilen.push(zeile);
  if (!zeilen.length) return [];
  const kopf = zeilen[0].map(x => x.trim());
  return zeilen.slice(1).map(z => Object.fromEntries(kopf.map((k, i) => [k, (z[i] ?? '').trim()])));
}

const SPALTEN = ['Event Date', 'Event Title', 'Price', 'Paid by (first name)', 'Sharers'];

// Flatastic-Zeilen → Einträge der App. vorhandene = schon gespeicherte Einträge (zum Erkennen von Doppelten).
// gesperrteMonate = schon abgeschlossene Monate („JJJJ-MM“): Einträge darin werden übersprungen.
// Ergebnis: { neu[], doppelt, gesperrt, fehlerhaft, unbekannt[], formatFalsch }
export function flatasticZuEintraegen(zeilen, personen, vorhandene = [], gesperrteMonate = []) {
  const ergebnis = { neu: [], doppelt: 0, gesperrt: 0, fehlerhaft: 0, unbekannt: [], formatFalsch: false };
  if (!zeilen.length || !SPALTEN.every(s => s in zeilen[0])) {
    ergebnis.formatFalsch = true;
    return ergebnis;
  }
  const idZuName = new Map(personen.map(p => [p.name.trim().toLowerCase(), p.id]));
  const schluessel = e => `${e.datum}|${e.titel.toLowerCase()}|${e.betrag}|${e.zahler}`;
  const bekannt = new Set(vorhandene.filter(e => !e.geloescht && e.typ !== 'ausgleich').map(schluessel));
  const unbekannt = new Set();

  for (const z of zeilen) {
    const name = z['Paid by (first name)'].trim();
    const zahler = idZuName.get(name.toLowerCase());
    const teiler = z.Sharers.split(',').map(s => s.trim()).filter(Boolean);
    const beteiligte = [];
    for (const n of teiler) {
      const id = idZuName.get(n.toLowerCase());
      if (id) beteiligte.push(id); else unbekannt.add(n);
    }
    if (!zahler) unbekannt.add(name);

    const preis = z.Price.trim();
    const negativ = preis.startsWith('-');
    const betrag = parseBetrag(negativ ? preis.slice(1) : preis);
    const datum = /^\d{4}-\d{2}-\d{2}/.test(z['Event Date']) ? z['Event Date'].slice(0, 10) : null;
    const titel = (z['Event Title'] || z.Item || '').trim();
    if (!zahler || !beteiligte.length || !betrag || !datum) {
      if (zahler || !name) ergebnis.fehlerhaft++;
      continue;
    }
    if (gesperrteMonate.includes(datum.slice(0, 7))) { ergebnis.gesperrt++; continue; }
    const eintrag = {
      typ: negativ ? 'einnahme' : 'ausgabe',
      datum, titel, betrag, zahler, beteiligte, kategorie: '', importiert: true,
    };
    if (bekannt.has(schluessel(eintrag))) { ergebnis.doppelt++; continue; }
    bekannt.add(schluessel(eintrag));
    ergebnis.neu.push(eintrag);
  }
  ergebnis.unbekannt = [...unbekannt];
  return ergebnis;
}
