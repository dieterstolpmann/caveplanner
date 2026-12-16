// To-do-Liste auf diesem Gerät (localStorage): für „nur lokal“ und für den Testmodus.
// Gegenstück mit gemeinsamer Datenbank: todo-cloud.js (gleiche Funktionen).

const lese = key => {
  try {
    const z = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(z)) return z;
  } catch { /* nichts oder kaputt gespeichert */ }
  return null;
};

export function todoAblage(key, geaendert) {
  let z = lese(key) ?? [];
  const sichern = () => {
    try { localStorage.setItem(key, JSON.stringify(z)); } catch { /* Speicher voll */ }
    geaendert();
  };
  const aendereEine = (id, f) => { z = z.map(a => (a.id === id ? f(a) : a)); sichern(); };
  return {
    daten: () => z,
    neuLaden() { z = lese(key) ?? z; },
    neu(aufgabe) { z = [...z, aufgabe]; sichern(); },
    // „teil“ ersetzt die genannten Felder
    aendere(id, teil) { aendereEine(id, a => ({ ...a, ...teil })); },
    // Zurückstellen gilt je Person: wert = { bis } setzt, null weckt wieder
    stelleZurueck(id, person, wert) {
      aendereEine(id, a => {
        const ruht = { ...a.ruht };
        if (wert) ruht[person] = wert; else delete ruht[person];
        return { ...a, ruht };
      });
    },
    loesche(id) { z = z.filter(a => a.id !== id); sichern(); },
  };
}

// ---------- Testmodus: Kopie der Daten, nur auf diesem Gerät (die Test-Uhr teilt sich die Liste mit dem Müllkalender) ----------

const FLAG = 'cave.todo.testmodus'; // E-Mail-Adresse des Kontos (oder „lokal“), für das der Testmodus läuft
const DATEN = 'cave.todo.testdaten';

export function testStarten(echt, konto, geaendert) {
  localStorage.setItem(DATEN, JSON.stringify(echt ?? []));
  localStorage.setItem(FLAG, konto);
  return todoAblage(DATEN, geaendert);
}
export const testFortsetzen = (konto, geaendert) =>
  (localStorage.getItem(FLAG) === konto && lese(DATEN) ? todoAblage(DATEN, geaendert) : null);
export const testGemerkt = () => !!localStorage.getItem(FLAG);
export function testBeenden() {
  for (const k of [FLAG, DATEN]) localStorage.removeItem(k);
}
