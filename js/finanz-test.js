// Testmodus der Finanzen: eine Kopie von Einträgen, Abschlüssen und Kategorien, die nur auf diesem Gerät liegt. Die echte
// Ablage (gemeinsame Datenbank oder lokal) wird dabei nie beschrieben. Personen und Einladungen (Haushalt) bleiben echt.
// Beim Beenden wird die Kopie verworfen. Gegenstück für die Einkaufslisten: einkauf-test.js.
const FLAG = 'cave.finanzen.testmodus'; // E-Mail-Adresse des Kontos (oder „lokal“), für das der Testmodus läuft
const DATEN = 'cave.finanzen.testdaten';
const ICH = 'cave.finanzen.testich'; // als wer im Test gehandelt wird (die echte Wahl bleibt unberührt)
const TEILE = ['eintraege', 'abschluesse', 'kategorien', 'kontoAktiv', 'zaehler'];

const kopie = o => JSON.parse(JSON.stringify(o));

// Gleiche Funktionen wie der Finanz-Teil von „speicher“
function ablage(z, geaendert) {
  const merke = () => { try { localStorage.setItem(DATEN, JSON.stringify(z)); } catch { /* Speicher voll */ } };
  const sichern = () => { merke(); geaendert(); };
  const setzeIn = (liste, objekt) => {
    const i = liste.findIndex(x => x.id === objekt.id);
    if (i === -1) liste.push(kopie(objekt)); else liste[i] = kopie(objekt);
  };
  merke();
  return {
    daten: () => z,
    async neueNr() { z.zaehler += 1; merke(); return z.zaehler; },
    async setzeEintrag(e) { setzeIn(z.eintraege, e); sichern(); },
    async setzeEintraege(liste) { for (const e of liste) setzeIn(z.eintraege, e); sichern(); },
    async setzeAbschluss(a) { setzeIn(z.abschluesse, a); sichern(); },
    async loescheAbschluss(id) { z.abschluesse = z.abschluesse.filter(a => a.id !== id); sichern(); },
    async loescheEintragEndgueltig(id) { z.eintraege = z.eintraege.filter(e => e.id !== id); sichern(); },
    async setzeEinstellungen(teil) { Object.assign(z, teil); sichern(); },
  };
}

export function testStarten(echt, konto, geaendert) {
  const z = kopie(Object.fromEntries(TEILE.map(k => [k, echt[k]])));
  localStorage.removeItem(ICH);
  localStorage.setItem(FLAG, konto);
  return ablage(z, geaendert);
}
// Nach dem Neuladen der App: die gemerkte Kopie weiterbenutzen (sonst null)
export function testFortsetzen(konto, geaendert) {
  if (localStorage.getItem(FLAG) !== konto) return null;
  try {
    const z = JSON.parse(localStorage.getItem(DATEN));
    return z && Array.isArray(z.eintraege) && Array.isArray(z.abschluesse) ? ablage(z, geaendert) : null;
  } catch { return null; }
}
export const testGemerkt = () => !!localStorage.getItem(FLAG);
export const testIch = () => localStorage.getItem(ICH);
export const setzeTestIch = id => (id ? localStorage.setItem(ICH, id) : localStorage.removeItem(ICH));
export function testBeenden() {
  for (const k of [FLAG, DATEN, ICH]) localStorage.removeItem(k);
}
