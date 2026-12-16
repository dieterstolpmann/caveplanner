// Kern der To-do-Liste: Wiederholungen, Abhaken, Zurückstellen, Einteilung für die Liste. Ohne Oberfläche und ohne Speicher.
//
// Aufgabe: { id, text, faellig: 'JJJJ-MM-TT'|null, wer: [Personen] (leer = egal), wichtig, vorlauf (Tage),
//            wdh: null | Wiederholung, angelegt: {von, am}, erledigt: {von, am}|null,
//            zuletzt: {von, am, war, plan?}|null (letztes Abhaken einer Wiederholung), ruht: { alle: {bis: 'JJJJ-MM-TTTHH:MM'|null} } (früher je Person, gilt weiter),
//            plan?: ursprünglicher Termin einer verschobenen Wiederholung (damit der Rhythmus bleibt) }
// Wiederholung (feste Termine):  { art: 'tag', n }               alle n Tage
//                                { art: 'woche', n, wtag }       wtag 0 = Montag … 6 = Sonntag
//                                { art: 'monatTag', n, tag }     am tag. des Monats (kürzere Monate: Monatsletzter)
//                                { art: 'monatWtag', n, nr, wtag } nr 1–4 oder -1 (letzter)
//                                { art: 'jahr', n, monat, tag }
// Wiederholung (Abstand):        { art: 'nach', n, einheit: 'tage'|'wochen'|'monate' }   ab dem Abhaken gerechnet
// Datumsangaben sind immer Text „JJJJ-MM-TT“ (Ortszeit), gerechnet wird in UTC.

import { plusTage } from './muell.js';

export { plusTage };

export const BALD = 7; // so viele Tage voraus steht eine Aufgabe unter „Bald“
export const ERLEDIGT_TAGE = 30; // so lange bleibt Erledigtes sichtbar

const teile = iso => iso.split('-').map(Number);
const iso = (j, m, t) => new Date(Date.UTC(j, m - 1, t)).toISOString().slice(0, 10);
const monatsLaenge = (j, m) => new Date(Date.UTC(j, m, 0)).getUTCDate();
export const wochentag = d => { const [j, m, t] = teile(d); return (new Date(Date.UTC(j, m - 1, t)).getUTCDay() + 6) % 7; };

// Termin im Monat (j, m), m darf über 12 hinausgehen
function imMonat(w, j, m) {
  j += Math.floor((m - 1) / 12);
  m = ((m - 1) % 12) + 1;
  const lang = monatsLaenge(j, m);
  if (w.art === 'monatTag' || w.art === 'jahr') return iso(j, m, Math.min(w.tag, lang));
  if (w.nr === -1) return iso(j, m, lang - ((wochentag(iso(j, m, lang)) - w.wtag + 7) % 7));
  return iso(j, m, 1 + ((w.wtag - wochentag(iso(j, m, 1)) + 7) % 7) + (w.nr - 1) * 7);
}

const plusMonate = (d, n) => {
  const [j, m, t] = teile(d);
  return imMonat({ art: 'monatTag', tag: t }, j, m + n);
};

// Erster Termin ab (einschließlich) „ab“
export function ersterTermin(w, ab) {
  const [j, m] = teile(ab);
  if (w.art === 'woche') return plusTage(ab, (w.wtag - wochentag(ab) + 7) % 7);
  if (w.art === 'monatTag' || w.art === 'monatWtag') {
    const hier = imMonat(w, j, m);
    return hier >= ab ? hier : imMonat(w, j, m + 1);
  }
  if (w.art === 'jahr') {
    const hier = imMonat(w, j, w.monat);
    return hier >= ab ? hier : imMonat(w, j + 1, w.monat);
  }
  return ab;
}

const schritt = (w, d) => {
  const [j, m] = teile(d);
  if (w.art === 'tag') return plusTage(d, w.n);
  if (w.art === 'woche') return plusTage(d, 7 * w.n);
  if (w.art === 'jahr') return imMonat(w, j + w.n, w.monat);
  return imMonat(w, j, m + w.n);
};

// Nächster Termin nach dem Abhaken. Liegengebliebenes stapelt sich nicht: der neue Termin liegt immer in der Zukunft
// und nie vor dem gerade abgehakten (auch wenn früher erledigt). „bisher“: der verschobene Termin, wenn er von „faellig“ abweicht.
export function naechsterTermin(w, faellig, heute, bisher = faellig) {
  if (w.art === 'nach') return w.einheit === 'monate' ? plusMonate(heute, w.n) : plusTage(heute, w.n * (w.einheit === 'wochen' ? 7 : 1));
  const grenze = [faellig, bisher, heute].filter(Boolean).sort().pop();
  let d = faellig ?? ersterTermin(w, heute);
  while (d <= grenze) d = schritt(w, d);
  return d;
}

// ---------- Abhaken: liefert die zu ändernden Felder ----------

export function abhaken(a, von, am) {
  if (!a.wdh) return { erledigt: { von, am }, ruht: {} };
  const heute = am.slice(0, 10);
  return {
    faellig: naechsterTermin(a.wdh, a.plan ?? a.faellig, heute, a.faellig), ruht: {},
    zuletzt: { von, am, war: a.faellig ?? heute, ...(a.plan && { plan: a.plan }) }, ...(a.plan && { plan: null }),
  };
}

export const zuruecknehmen = a => (a.wdh ? { faellig: a.zuletzt.war, zuletzt: null, ...(a.zuletzt.plan && { plan: a.zuletzt.plan }) } : { erledigt: null });

// ---------- Anzeige ----------

export const betrifft = (a, person) => !a.wer?.length || a.wer.includes(person);

// jetzt: 'JJJJ-MM-TTTHH:MM'
export function ruht(a, person, jetzt) {
  const r = a.ruht?.alle ?? a.ruht?.[person];
  return !!r && (!r.bis || jetzt < r.bis);
}

// Gehört oben als Hinweis hin (ohne Rücksicht aufs Zurückstellen)?
export const dran = (a, heute) => !!a.wichtig && !a.erledigt && (!a.faellig || heute >= plusTage(a.faellig, -(a.vorlauf ?? 0)));

const nachTermin = (a, b) => (a.faellig ?? '9999').localeCompare(b.faellig ?? '9999') || (b.wichtig ? 1 : 0) - (a.wichtig ? 1 : 0)
  || String(a.angelegt?.am).localeCompare(String(b.angelegt?.am));

export function hinweise(aufgaben, person, jetzt) {
  const heute = jetzt.slice(0, 10);
  return aufgaben.filter(a => dran(a, heute) && betrifft(a, person) && !ruht(a, person, jetzt)).sort(nachTermin);
}

// Einteilung der Liste. „erledigt“: abgehakte Aufgaben und das letzte Abhaken von Wiederholungen, Neuestes zuerst.
export function einteilen(aufgaben, heute) {
  const g = { ueber: [], heute: [], bald: [], irgendwann: [], spaeter: [], erledigt: [] };
  const bald = plusTage(heute, BALD);
  const seit = plusTage(heute, -ERLEDIGT_TAGE);
  for (const a of [...aufgaben].sort(nachTermin)) {
    const fertig = a.wdh ? a.zuletzt : a.erledigt;
    if (fertig && fertig.am.slice(0, 10) >= seit) g.erledigt.push({ a, stand: fertig });
    if (a.erledigt && !a.wdh) continue;
    const gruppe = !a.faellig ? 'irgendwann' : a.faellig < heute ? 'ueber' : a.faellig === heute ? 'heute' : a.faellig <= bald ? 'bald' : 'spaeter';
    g[gruppe].push(a);
  }
  g.erledigt.sort((x, y) => y.stand.am.localeCompare(x.stand.am));
  return g;
}

// Zurückstellen: Zeitpunkt, bis zu dem der Hinweis ruht (null = bis auf Weiteres)
export function ruheBis(wahl, jetzt, datum) {
  const heute = jetzt.slice(0, 10);
  if (wahl === 'abend') return heute + 'T18:00';
  if (wahl === 'morgen') return plusTage(heute, 1) + 'T00:00';
  if (wahl === 'tage3') return plusTage(heute, 3) + 'T00:00';
  if (wahl === 'woche') return plusTage(heute, 7) + 'T00:00';
  if (wahl === 'datum') return datum + 'T00:00';
  return null;
}

// Verschieben: neuer Termin für alle. Liegt er innerhalb des Vorlaufs, ruht der Hinweis bis dahin.
export function verschieben(a, neu, heute) {
  return {
    faellig: neu,
    ...(a.wdh && { plan: a.plan ?? a.faellig ?? null }),
    ruht: dran({ ...a, faellig: neu }, heute) ? { alle: { bis: neu + 'T00:00' } } : {},
  };
}

// Vorschlag für die Auswahlfelder, wenn eine Wiederholung neu gewählt wird: passend zum Datum
export function vorschlag(art, datum) {
  const [, monat, tag] = teile(datum);
  const wtag = wochentag(datum);
  const nr = tag > 28 ? -1 : Math.ceil(tag / 7);
  return { art, n: 1, wtag, tag, monat, nr, einheit: 'wochen' };
}

// Nur die Felder behalten, die zur Art gehören
export function sauberWdh(w) {
  if (!w?.art) return null;
  const felder = { tag: ['n'], woche: ['n', 'wtag'], monatTag: ['n', 'tag'], monatWtag: ['n', 'nr', 'wtag'], jahr: ['n', 'monat', 'tag'], nach: ['n', 'einheit'] }[w.art];
  return felder ? Object.fromEntries([['art', w.art], ...felder.map(f => [f, w[f]])]) : null;
}
