// Müllkalender auf diesem Gerät (localStorage): für „nur lokal“ und für den Testmodus.
// Gegenstück mit gemeinsamer Datenbank: muell-cloud.js (gleiche Funktionen).

const lese = key => {
  try {
    const z = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(z?.termine) && z.haken) return z;
  } catch { /* nichts oder kaputt gespeichert */ }
  return null;
};

export function muellAblage(key, geaendert) {
  let z = lese(key) ?? { termine: [], haken: {}, importiert: null };
  const sichern = () => {
    try { localStorage.setItem(key, JSON.stringify(z)); } catch { /* Speicher voll */ }
    geaendert();
  };
  return {
    daten: () => z,
    neuLaden() { z = lese(key) ?? z; },
    setzeTermine(termine, importiert) { z = { ...z, termine, importiert }; sichern(); },
    setzeInklusive(anzahl) { z = { ...z, inklusive: anzahl }; sichern(); },
    setzeVorlauf(jahr, anzahl) { z = { ...z, vorlauf: { ...z.vorlauf, [jahr]: anzahl } }; sichern(); },
    // wert = { von, am } setzt den Haken, null nimmt ihn zurück
    setzeHaken(termin, feld, wert) {
      const h = { ...z.haken[termin] };
      if (wert) h[feld] = wert; else delete h[feld];
      z = { ...z, haken: { ...z.haken, [termin]: h } };
      sichern();
    },
  };
}

// ---------- Testmodus: Kopie der Daten und eine eigene Uhr, nur auf diesem Gerät ----------

const FLAG = 'cave.muell.testmodus'; // E-Mail-Adresse des Kontos (oder „lokal“), für das der Testmodus läuft
const DATEN = 'cave.muell.testdaten';
const TAGE = 'cave.muell.testtage'; // so viele Tage geht die Test-Uhr vor oder nach

export function testStarten(echt, konto, geaendert) {
  const kopie = { termine: echt?.termine ?? [], haken: echt?.haken ?? {}, importiert: echt?.importiert ?? null, inklusive: echt?.inklusive, vorlauf: echt?.vorlauf };
  localStorage.setItem(DATEN, JSON.stringify(kopie));
  localStorage.setItem(FLAG, konto);
  localStorage.removeItem(TAGE);
  return muellAblage(DATEN, geaendert);
}
// Nach dem Neuladen der App: die gemerkte Kopie weiterbenutzen (sonst null)
export const testFortsetzen = (konto, geaendert) =>
  (localStorage.getItem(FLAG) === konto && lese(DATEN) ? muellAblage(DATEN, geaendert) : null);
export const testGemerkt = () => !!localStorage.getItem(FLAG);
export const testTage = () => Number(localStorage.getItem(TAGE)) || 0;
export const setzeTestTage = n => localStorage.setItem(TAGE, String(n));
export function testBeenden() {
  for (const k of [FLAG, DATEN, TAGE]) localStorage.removeItem(k);
}
