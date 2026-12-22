// Benachrichtigungen in der Android-App (Menü → Benachrichtigungen). Im Browser tut dieser Teil nichts: Es gibt dort weder die Brücke
// zu Android noch die Menüzeile. Die Rechnung (was wann gemeldet wird) steht in meldungen-plan.js.
//
// Technik: Die Meldungen sind von Android geplante „lokale“ Benachrichtigungen (Plugin @capacitor/local-notifications der Hülle).
// Bei jedem Öffnen und bei jeder Änderung an Müll, To-dos oder Einstellungen wird alles Geplante verworfen und für die nächsten
// VORAUS Tage neu angelegt. Es gibt keinen Server, der Meldungen schickt: Ein anderes Handy, das etwas abhakt, erreicht dieses erst beim nächsten Öffnen.
import { t, datumKurz } from './i18n.js';
import { speicher } from './speicher.js';
import { ich, esc, zeichne } from './gemeinsam.js';
import { STANDARD, VORAUS, planeMeldungen, kennung } from './meldungen-plan.js';

const KEY = 'cave.meldungen.v1'; // Einstellungen dieses Geräts
const PLAN = 'cave.meldungen.plan'; // Merkzettel des zuletzt angelegten Plans (spart unnötiges Neuplanen)

export const nativ = () => !!(window.Capacitor?.isNativePlatform?.() && window.Capacitor?.nativePromise);
const brief = (methode, daten = {}) => window.Capacitor.nativePromise('LocalNotifications', methode, daten);

export const lese = () => { try { return { ...STANDARD, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { ...STANDARD }; } };
function speichere(teil) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...lese(), ...teil })); } catch { /* Speicher voll */ }
  plane();
}

let erlaubnis = null; // 'granted' | 'denied' | 'prompt' | null (noch nicht gefragt)
async function pruefeErlaubnis(fragen = false) {
  try {
    let p = await brief('checkPermissions');
    if (fragen && p.display !== 'granted' && p.display !== 'denied') p = await brief('requestPermissions');
    erlaubnis = p.display;
  } catch (err) { console.warn('Benachrichtigungen:', err); erlaubnis = null; }
  return erlaubnis === 'granted';
}

// ---------- Inhalt der Meldungen ----------

function inhalt(m) {
  const sorten = (m.sorten ?? []).map(s => t('muell.sorte.' + s)).join(', ');
  if (m.art === 'raus') return { titel: t('meldungen.raus.titel'), text: sorten, kanal: 'muell' };
  if (m.art === 'rein') return { titel: t('meldungen.rein.titel'), text: t('meldungen.rein.text', { sorten }), kanal: 'muell' };
  if (m.art === 'noch') return { titel: t('meldungen.noch.titel'), text: sorten, kanal: 'muell' };
  const zeilen = m.aufgaben.map(a => (a.faellig === m.datum ? a.text : `${datumKurz(a.faellig)}: ${a.text}`));
  if (m.weitere) zeilen.push(t('meldungen.todo.weitere', { n: m.weitere }));
  return { titel: t('meldungen.todo.titel'), text: zeilen.join('\n'), kanal: 'todo' };
}

const alsMeldung = (m, i = inhalt(m)) => ({
  id: m.id, title: i.titel, body: i.text, largeBody: i.text, channelId: i.kanal, extra: { art: m.art },
  schedule: { at: m.zeit.toISOString(), allowWhileIdle: true },
  isExactNotification: false, // „ungefähr zur Uhrzeit“ genügt; sonst schickt Android in die Einstellungen „Alarme & Erinnerungen“
});

async function kanaele() {
  for (const [id, name] of [['muell', t('meldungen.kanal.muell')], ['todo', t('meldungen.kanal.todo')]]) {
    await brief('createChannel', { id, name, importance: 4, visibility: 1, vibration: true });
  }
}

// ---------- Planen ----------

let wartet = 0;
let laeuft = false;
let nochmal = false;
export function plane() {
  if (!nativ()) return;
  clearTimeout(wartet);
  wartet = setTimeout(arbeite, 1500); // Änderungen kommen oft gebündelt
}

async function arbeite() {
  if (laeuft) { nochmal = true; return; }
  laeuft = true;
  try {
    const einst = lese();
    const muell = speicher.muell.daten();
    const todos = speicher.todo.daten();
    // Solange etwas noch lädt, nichts verwerfen: sonst gingen die Meldungen des anderen Bereichs verloren
    if (einst.an && ((einst.muell && !muell) || (einst.todo && !todos))) return;
    if (einst.an && !await pruefeErlaubnis()) return;
    const liste = einst.an ? planeMeldungen({
      termine: muell?.termine ?? [], haken: muell?.haken ?? {}, aufgaben: todos ?? [], person: speicher.meinePerson() ?? ich, jetzt: new Date(), einst,
    }) : [];
    const fertig = liste.map(m => alsMeldung(m));
    const merkzettel = JSON.stringify(fertig);
    if (merkzettel === localStorage.getItem(PLAN)) return;
    const offen = (await brief('getPending')).notifications ?? [];
    if (offen.length) await brief('cancel', { notifications: offen.map(n => ({ id: n.id })) });
    if (fertig.length) { await kanaele(); await brief('schedule', { notifications: fertig }); }
    localStorage.setItem(PLAN, merkzettel);
  } catch (err) {
    console.warn('Benachrichtigungen:', err);
    localStorage.removeItem(PLAN);
  } finally {
    laeuft = false;
    if (nochmal) { nochmal = false; plane(); }
  }
}

// Einmal beim Start der App
export function starteMeldungen() {
  if (!nativ()) return;
  speicher.muell.beiAenderung(plane);
  speicher.todo.beiAenderung(plane);
  speicher.beiAenderung(plane); // Person und Haushalt
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') plane(); });
  pruefeErlaubnis().then(plane);
}

// ---------- Menü ----------

export function meldungenKarte() {
  const e = lese();
  const an = e.an && erlaubnis === 'granted';
  const zeit = (id, text, wert) => `<label for="${id}">${esc(t(text))}</label><input type="time" id="${id}" value="${esc(wert)}" required>`;
  const haken = (id, text, wert) => `<label class="schalter"><input type="checkbox" id="${id}" ${wert ? 'checked' : ''}> ${esc(t(text))}</label>`;
  const status = erlaubnis === 'denied' ? t('meldungen.verweigert') : an ? t('meldungen.erlaubt') : t('meldungen.offen');
  return `<section class="karte"><label class="schalter"><input type="checkbox" id="meldAn" ${an ? 'checked' : ''}> ${esc(t('meldungen.an'))}</label>
    <p class="leise">${esc(status)}</p>${an ? `
    ${haken('meldMuell', 'meldungen.muell', e.muell)}${e.muell ? zeit('meldRausUhr', 'meldungen.rausUhr', e.rausUhr) + zeit('meldReinUhr', 'meldungen.reinUhr', e.reinUhr) : ''}
    ${haken('meldTodo', 'meldungen.todo', e.todo)}${e.todo ? zeit('meldTodoUhr', 'meldungen.todoUhr', e.todoUhr) : ''}
    <button type="button" class="sek breit" data-aktion="meld-test">${esc(t('meldungen.test'))}</button>` : ''}
    <p class="leise">${esc(t('meldungen.hinweis', { tage: VORAUS }))}</p></section>`;
}

export async function meldungenAenderung(el) {
  if (!nativ() || !el.id?.startsWith('meld')) return;
  if (el.id === 'meldAn') {
    if (el.checked) {
      const erlaubt = await pruefeErlaubnis(true);
      speichere({ an: erlaubt });
    } else speichere({ an: false });
  } else if (el.id === 'meldMuell') speichere({ muell: el.checked });
  else if (el.id === 'meldTodo') speichere({ todo: el.checked });
  else if (el.value && /^\d\d:\d\d$/.test(el.value)) {
    const feld = { meldRausUhr: 'rausUhr', meldReinUhr: 'reinUhr', meldTodoUhr: 'todoUhr' }[el.id];
    if (feld) speichere({ [feld]: el.value });
  }
  zeichne();
}

// Eine Meldung in 10 Sekunden, damit man sieht, wie sie aussieht und ob Android sie zulässt
export async function meldungenTest() {
  if (!nativ() || !await pruefeErlaubnis(true)) return zeichne();
  await kanaele();
  await brief('schedule', { notifications: [{
    id: kennung('test'), title: t('meldungen.testTitel'), body: t('meldungen.testText'), channelId: 'muell',
    schedule: { at: new Date(Date.now() + 10000).toISOString(), allowWhileIdle: true }, isExactNotification: false,
  }] });
}
