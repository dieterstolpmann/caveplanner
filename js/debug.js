// Debug Mode: blendet alle Testfunktionen ein. Den Schalter sieht nur ein Testkonto (siehe speicher.testkonto);
// die Wahl gilt für dieses Gerät. Bewusst ohne Importe, damit die Datenablagen ihn benutzen können.
const WAHL = 'cave.debug';
const BESITZER = 'cave.besitzer'; // auf diesem Gerät war schon ein Testkonto angemeldet (für „nur lokal“)

export const debugGewaehlt = () => localStorage.getItem(WAHL) === '1';
export const setzeDebug = an => localStorage.setItem(WAHL, an ? '1' : '0');
export const besitzerGeraet = () => localStorage.getItem(BESITZER) === '1';
export const merkeBesitzerGeraet = () => localStorage.setItem(BESITZER, '1');
