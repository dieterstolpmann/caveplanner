// Testmodus der Einkaufsseite: eine Kopie der Listen und Vorgaben, die nur auf diesem Gerät liegt. Die echte Ablage
// (gemeinsame Datenbank oder lokal) wird dabei nie beschrieben. Beim Beenden wird die Kopie verworfen.
const FLAG = 'cave.einkauf.testmodus'; // E-Mail-Adresse des Kontos (oder „lokal“), für das der Testmodus läuft
const DATEN = 'cave.einkauf.testdaten';

const marke = ich => ich || 'lokal';

// Sieht für die Oberfläche aus wie die echte Ablage (speicher.einkauf)
function adapter(z, ich) {
  return {
    modus: 'test',
    ich,
    daten: () => z,
    bereit: () => true,
    leer: () => false,
    beiAenderung: () => () => {},
    speichere(neu) { z = neu; try { localStorage.setItem(DATEN, JSON.stringify(neu)); } catch { /* Speicher voll */ } },
  };
}

export function testStarten(echt, ich) {
  const kopie = JSON.parse(JSON.stringify(echt));
  const a = adapter(kopie, ich);
  a.speichere(kopie);
  localStorage.setItem(FLAG, marke(ich));
  return a;
}
// Nach dem Neuladen der App: die gemerkte Kopie weiterbenutzen (sonst null)
export function testFortsetzen(ich) {
  if (localStorage.getItem(FLAG) !== marke(ich)) return null;
  try {
    const z = JSON.parse(localStorage.getItem(DATEN));
    return z?.v === 1 && Array.isArray(z.listen) && z.katalog ? adapter(z, ich) : null;
  } catch { return null; }
}
export const testGemerkt = () => !!localStorage.getItem(FLAG);
export function testBeenden() {
  localStorage.removeItem(FLAG);
  localStorage.removeItem(DATEN);
}
