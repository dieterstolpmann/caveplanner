// Plan der Benachrichtigungen (nur in der Android-App): was soll wann gemeldet werden? Reine Rechnung, ohne Oberfläche und ohne Android.
//
// Müll:   „Rausstellen“ am Abend vor der Leerung, „Reinholen“ am Tag der Leerung (und weiter, solange die Tonne laut Haken draußen steht).
//         Nichts, wenn schon abgehakt ist oder „Nicht nötig“ gewählt wurde.
// To-do:  nur wichtige (★) Aufgaben mit Datum, die diese Person betreffen: an dem Tag, an dem der Hinweis oben erscheint (Fälligkeit minus Vorlauf),
//         und am Fälligkeitstag selbst. Zurückgestellte Aufgaben bleiben still.
// Je Art und Tag gibt es höchstens eine Meldung (mehrere Tonnen bzw. Aufgaben stehen zusammen darin).
import { MIT_HAKEN, SORTEN, RUECKBLICK, schluessel, plusTage } from './muell.js';
import { betrifft, ruht } from './todo.js';

export const STANDARD = { an: false, muell: true, todo: true, rausUhr: '18:00', reinUhr: '17:00', todoUhr: '08:00' };
export const VORAUS = 21; // so viele Tage im Voraus werden Meldungen angelegt (bei jedem Öffnen der App neu)
export const MAX_AUFGABEN = 3; // so viele Aufgaben stehen einzeln in einer Meldung, der Rest als „und n weitere“

const pad = n => String(n).padStart(2, '0');
export const isoTag = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isoMinute = d => `${isoTag(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

// „JJJJ-MM-TT“ + „HH:MM“ als Zeitpunkt in der Ortszeit des Geräts
export function zeitpunkt(datum, uhr) {
  const [j, m, t] = datum.split('-').map(Number);
  const [h, min] = String(uhr).split(':').map(Number);
  return new Date(j, m - 1, t, h || 0, min || 0, 0, 0);
}

// Feste Zahl für Android (die Kennung muss eine ganze Zahl sein); gleiche Art + Tag ergibt immer dieselbe
export function kennung(text) {
  let h = 7;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h % 2000000000) + 1;
}

// Ergebnis: Liste { id, art: 'raus'|'rein'|'noch'|'todo', datum, zeit: Date, sorten?: [Sorte], aufgaben?: [{ text, faellig }], weitere?: n } nach Zeit sortiert.
//   art 'noch': Tonne steht laut Haken noch draußen, obwohl die Leerung schon vorbei ist.
export function planeMeldungen({ termine = [], haken = {}, aufgaben = [], person = null, jetzt = new Date(), einst = STANDARD }) {
  const heute = isoTag(jetzt);
  const ende = plusTage(heute, VORAUS);
  const gruppen = new Map(); // „art_datum“ → Meldung
  const lege = (art, datum, uhr, zusatz) => {
    const zeit = zeitpunkt(datum, uhr);
    if (zeit <= jetzt || datum > ende) return null;
    const key = art + '_' + datum;
    if (!gruppen.has(key)) gruppen.set(key, { id: kennung(key), art, datum, zeit, ...zusatz });
    return gruppen.get(key);
  };

  if (einst.muell) {
    for (const t of termine) {
      if (!MIT_HAKEN.has(t.s)) continue;
      const h = haken[schluessel(t)] ?? {};
      if (h.nicht && !h.raus) continue; // „Nicht nötig“ gilt, solange nichts rausgestellt wurde
      if (t.d >= heute && t.d <= plusTage(ende, 1)) {
        if (!h.raus && !h.nicht) lege('raus', plusTage(t.d, -1), einst.rausUhr, { sorten: [] })?.sorten.push(t.s);
        if (!h.rein) lege('rein', t.d, einst.reinUhr, { sorten: [] })?.sorten.push(t.s);
      } else if (t.d < heute && t.d >= plusTage(heute, -RUECKBLICK) && h.raus && !h.rein) {
        // draußen vergessen: heute noch, sonst morgen zur Reinhol-Zeit erinnern
        const tag = zeitpunkt(heute, einst.reinUhr) > jetzt ? heute : plusTage(heute, 1);
        lege('noch', tag, einst.reinUhr, { sorten: [] })?.sorten.push(t.s);
      }
    }
    for (const g of gruppen.values()) if (g.sorten) g.sorten.sort((a, b) => SORTEN.indexOf(a) - SORTEN.indexOf(b));
  }

  if (einst.todo) {
    const todos = new Map(); // Tag → [Aufgaben]
    for (const a of aufgaben) {
      if (!a.wichtig || a.erledigt || !a.faellig || !betrifft(a, person)) continue;
      for (const tag of new Set([plusTage(a.faellig, -(a.vorlauf ?? 0)), a.faellig])) {
        const zeit = zeitpunkt(tag, einst.todoUhr);
        if (zeit <= jetzt || tag > ende || ruht(a, person, isoMinute(zeit))) continue;
        if (!todos.has(tag)) todos.set(tag, []);
        todos.get(tag).push(a);
      }
    }
    for (const [tag, liste] of todos) {
      liste.sort((a, b) => (a.faellig ?? '').localeCompare(b.faellig ?? '') || String(a.text).localeCompare(String(b.text)));
      const m = lege('todo', tag, einst.todoUhr, {});
      if (!m) continue;
      m.aufgaben = liste.slice(0, MAX_AUFGABEN).map(a => ({ text: a.text, faellig: a.faellig }));
      m.weitere = Math.max(0, liste.length - MAX_AUFGABEN);
    }
  }
  return [...gruppen.values()].sort((a, b) => a.zeit - b.zeit || a.id - b.id);
}
