// Rechenkern der Haushalts-App. Reine Rechnung, ohne Oberfläche und ohne Speicher.
// Alle Beträge sind GANZE CENT (Zahl 1250 = 12,50 €). So rundet nichts „krumm“.
//
// Vorzeichen bei den Ständen: plus = diese Person BEKOMMT noch Geld, minus = sie SCHULDET noch Geld.
//
// Eintragsarten:
//   ausgabe    { zahler, beteiligte[], betrag }  – zahler hat bezahlt, die beteiligten teilen sich den Betrag gleich
//   einnahme   { zahler, beteiligte[], betrag }  – zahler hat das Geld erhalten, die beteiligten haben Anspruch darauf
//   ausgleich  { von, an, betrag }               – „von“ hat „an“ Geld überwiesen (gleicht Stände aus)
// zahler = KONTO bedeutet: lief übers Gemeinschaftskonto → keine Verrechnung zwischen den Personen (wird nur gelistet).

export const KONTO = 'konto';

// Währungen zur Auswahl (Menü → Finanzen), gilt je Haushalt. Ergänzen: hier das Kürzel nach ISO 4217 eintragen, der Name
// kommt vom Browser. Nur Währungen mit 2 Nachkommastellen, weil Beträge als ganze Cent gespeichert werden (Yen o. Ä. ginge nicht).
export const WAEHRUNGEN = ['EUR', 'USD', 'GBP', 'CHF'];
const WAEHRUNGSZEICHEN = new RegExp(`\\s|€|\\$|£|${WAEHRUNGEN.join('|')}`, 'gi');

// Text wie „12,5“, „12.50“, „1.234,50“ oder „12 €“ in ganze Cent umwandeln. Ungültig → null.
export function parseBetrag(text) {
  if (typeof text !== 'string') return null;
  const s = text.replace(WAEHRUNGSZEICHEN, '');
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const letzteKomma = s.lastIndexOf(',');
  const letzterPunkt = s.lastIndexOf('.');
  const i = Math.max(letzteKomma, letzterPunkt);
  let ganz = s;
  let dez = '';
  if (i !== -1) {
    const nach = s.slice(i + 1);
    const trenner = s[i];
    if (nach.length <= 2) {
      ganz = s.slice(0, i);
      dez = nach;
    } else if (trenner === '.' && nach.length === 3) {
      ganz = s; // Punkt als Tausendertrenner („1.234“)
    } else {
      return null;
    }
  }
  ganz = ganz.replace(/[.,]/g, '');
  if (ganz.length > 9) return null;
  return Number(ganz || '0') * 100 + Number(dez.padEnd(2, '0') || '0');
}

// Betrag gleichmäßig auf die Beteiligten verteilen. Bleibt ein Rest-Cent übrig, bekommt ihn jemand anderes
// als beim letzten Eintrag (abhängig von der laufenden Nummer nr), damit es auf Dauer fair bleibt.
// Ergebnis: { personId: cent }, Summe = betrag.
export function teile(betrag, beteiligte, nr = 0) {
  const liste = [...new Set(beteiligte)].sort();
  const ergebnis = {};
  const n = liste.length;
  if (n === 0) return ergebnis;
  const basis = Math.floor(betrag / n);
  const rest = betrag - basis * n;
  for (const id of liste) ergebnis[id] = basis;
  for (let i = 0; i < rest; i++) ergebnis[liste[(nr + i) % n]] += 1;
  return ergebnis;
}

// Stand je Person aus einer Liste von Einträgen. Gelöschte Einträge zählen nicht.
export function salden(eintraege, personenIds) {
  const s = {};
  for (const id of personenIds) s[id] = 0;
  const add = (id, v) => {
    if (id == null || id === KONTO) return;
    s[id] = (s[id] ?? 0) + v;
  };
  for (const e of eintraege) {
    if (e.geloescht) continue;
    if (e.typ === 'ausgleich') {
      add(e.von, e.betrag);
      add(e.an, -e.betrag);
      continue;
    }
    if (e.zahler === KONTO) continue;
    const vorzeichen = e.typ === 'einnahme' ? -1 : 1;
    add(e.zahler, vorzeichen * e.betrag);
    const anteile = teile(e.betrag, e.beteiligte ?? [], e.nr ?? 0);
    for (const [id, v] of Object.entries(anteile)) add(id, -vorzeichen * v);
  }
  return s;
}

// Wer überweist wem wie viel, damit alle Stände auf 0 kommen – mit möglichst wenigen Überweisungen.
export function ausgleichsvorschlag(stand) {
  const bekommer = [];
  const zahler = [];
  for (const [id, v] of Object.entries(stand)) {
    if (v > 0) bekommer.push({ id, v });
    else if (v < 0) zahler.push({ id, v: -v });
  }
  const ordnen = (a, b) => b.v - a.v || a.id.localeCompare(b.id);
  bekommer.sort(ordnen);
  zahler.sort(ordnen);
  const ergebnis = [];
  let i = 0;
  let j = 0;
  while (i < bekommer.length && j < zahler.length) {
    const m = Math.min(bekommer[i].v, zahler[j].v);
    ergebnis.push({ von: zahler[j].id, an: bekommer[i].id, betrag: m });
    bekommer[i].v -= m;
    zahler[j].v -= m;
    if (bekommer[i].v === 0) i++;
    if (zahler[j].v === 0) j++;
  }
  return ergebnis;
}

// Noch nicht abgeschlossene Einträge (gehören zum laufenden Zeitraum).
export const offene = eintraege => eintraege.filter(e => !e.abschluss);

// Kennzahlen für die Übersicht (Gemeinschaftskonto und Ausgleichszahlungen zählen nicht mit).
export function summen(eintraege) {
  let ausgaben = 0;
  let einnahmen = 0;
  let anzahl = 0;
  for (const e of eintraege) {
    if (e.geloescht) continue;
    anzahl++;
    if (e.typ === 'ausgleich' || e.zahler === KONTO) continue;
    if (e.typ === 'einnahme') einnahmen += e.betrag;
    else ausgaben += e.betrag;
  }
  return { ausgaben, einnahmen, anzahl };
}

// Frühestes und spätestes Datum (JJJJ-MM-TT) der nicht gelöschten Einträge, sonst null.
export function zeitraum(eintraege) {
  const daten = eintraege.filter(e => !e.geloescht).map(e => e.datum).sort();
  return daten.length ? { von: daten[0], bis: daten[daten.length - 1] } : null;
}

// ---------- Gemeinsame Konten ----------
// Wer gemeinsame Konten hat (z. B. Anna und Ben), rechnet untereinander nicht ab: Im Abschluss zählt
// dann der gemeinsame Betrag. Jede Person hat dafür eine „gruppe“ (Kennung, bei eigenen Konten die eigene id).
export const gruppeVon = person => person.gruppe || person.id;

// Stand je Gruppe: [{ id, mitglieder[], betrag }] in der Reihenfolge der Personenliste
export function gruppenStaende(stand, personen) {
  const gruppen = new Map();
  for (const p of personen) {
    const g = gruppeVon(p);
    if (!gruppen.has(g)) gruppen.set(g, { id: g, mitglieder: [], betrag: 0 });
    const x = gruppen.get(g);
    x.mitglieder.push(p.id);
    x.betrag += stand[p.id] ?? 0;
  }
  return [...gruppen.values()];
}

// Wer überweist wem (Gruppe → Gruppe), damit alles ausgeglichen ist
export const gruppenAusgleich = (stand, personen) =>
  ausgleichsvorschlag(Object.fromEntries(gruppenStaende(stand, personen).map(g => [g.id, g.betrag])));

// ---------- Monate ----------
// Abgeschlossen wird immer ein ganzer Monat („JJJJ-MM“). Zum Monat gehört, was laut Datum des Eintrags in ihm liegt.
export const monatVon = datum => datum.slice(0, 7);

// Monate, in denen noch offene Einträge liegen: [{ monat: '2026-10', anzahl }], früheste zuerst
export function offeneMonate(eintraege) {
  const zaehler = new Map();
  for (const e of eintraege) {
    if (e.abschluss || e.geloescht) continue;
    const m = monatVon(e.datum);
    zaehler.set(m, (zaehler.get(m) ?? 0) + 1);
  }
  return [...zaehler.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([monat, anzahl]) => ({ monat, anzahl }));
}

// Ein Monat darf erst abgeschlossen werden, wenn er vorbei ist (heuteIso = „JJJJ-MM-TT“).
export const abschliessbar = (monat, heuteIso) => monat < monatVon(heuteIso);

// ---------- Übertrag ----------
// Statt zu überweisen, kann der offene Stand beim Abschluss auf den 1. des Folgemonats mitgenommen werden. Der Abschluss
// merkt sich dafür nur die Posten (uebertrag: { am, posten: [{ von, an, betrag }] }). Angezeigt werden sie als Ausgleichs-Zeilen,
// die nirgends als Eintrag gespeichert sind: Wird der Abschluss rückgängig gemacht, verschwinden sie damit von selbst.
// „von“ ist, wer das Geld noch bekommt, „an“, wer es noch schuldet (so ergibt salden() wieder genau den Stand je Person).
export const uebertragPosten = stand => ausgleichsvorschlag(stand).map(v => ({ von: v.an, an: v.von, betrag: v.betrag }));
export const uebertragEintraege = abschluesse => abschluesse.flatMap(a => (a.uebertrag?.posten ?? []).map((p, i) => ({
  id: `ue_${a.id}_${i}`, typ: 'ausgleich', datum: a.uebertrag.am, titel: '', ...p, uebertrag: a.id, herkunft: a.monat,
  // ist der Folgemonat abgeschlossen, gehört die Zeile zu dessen Abschluss
  abschluss: abschluesse.find(b => b.monat === monatVon(a.uebertrag.am))?.id,
})));

// Erster Tag des Folgemonats („JJJJ-MM-TT“) – ab da ist der Monat abschließbar
export function ersterTagNach(monat) {
  const [j, m] = monat.split('-').map(Number);
  return m === 12 ? `${j + 1}-01-01` : `${j}-${String(m + 1).padStart(2, '0')}-01`;
}
