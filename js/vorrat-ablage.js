// Notvorrat auf diesem Gerät (localStorage): für „nur lokal“ und für den Testmodus.
// Gegenstück mit gemeinsamer Datenbank: vorrat-cloud.js (gleiche Funktionen).

const lese = key => {
  try {
    const z = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(z)) return z;
  } catch { /* nichts oder kaputt gespeichert */ }
  return null;
};

export function vorratAblage(key, geaendert) {
  let z = lese(key) ?? [];
  const sichern = () => {
    try { localStorage.setItem(key, JSON.stringify(z)); } catch { /* Speicher voll */ }
    geaendert();
  };
  const aendereEinen = (id, f) => { z = z.map(a => (a.id === id ? f(a) : a)); sichern(); };
  return {
    daten: () => z,
    neuLaden() { z = lese(key) ?? z; },
    neu(liste) { z = [...z, ...liste]; sichern(); },
    // „teil“ ersetzt die genannten Felder
    aendere(id, teil) { aendereEinen(id, a => ({ ...a, ...teil })); },
    // charge = null entfernt sie
    setzeCharge(id, cid, charge) {
      aendereEinen(id, a => {
        const chargen = { ...a.chargen };
        if (charge) chargen[cid] = charge; else delete chargen[cid];
        return { ...a, chargen };
      });
    },
    loesche(id) { z = z.filter(a => a.id !== id); sichern(); },
  };
}

// ---------- Testmodus: Kopie der Daten, nur auf diesem Gerät ----------

const FLAG = 'cave.vorrat.testmodus'; // E-Mail-Adresse des Kontos (oder „lokal“), für das der Testmodus läuft
const DATEN = 'cave.vorrat.testdaten';

export function testStarten(echt, konto, geaendert) {
  localStorage.setItem(DATEN, JSON.stringify(echt ?? []));
  localStorage.setItem(FLAG, konto);
  return vorratAblage(DATEN, geaendert);
}
export const testFortsetzen = (konto, geaendert) =>
  (localStorage.getItem(FLAG) === konto && lese(DATEN) ? vorratAblage(DATEN, geaendert) : null);
export const testGemerkt = () => !!localStorage.getItem(FLAG);
export function testBeenden() {
  for (const k of [FLAG, DATEN]) localStorage.removeItem(k);
}
