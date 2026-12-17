// Symbole der Hauptnavigation als einfache Linien-Grafiken (SVG, Farbe folgt dem Text).
// Aus bzw. im Stil von Feather Icons (MIT); der Geldschein folgt Lucide „banknote“ (ISC).
// Lizenzhinweise: THIRD-PARTY-NOTICES.txt und js/lang/info.js.
const svg = inhalt =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inhalt}</svg>`;

export const ICONS = {
  einkaufen: svg('<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>'),
  finanzen: svg('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>'),
  muell: svg('<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
  todo: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>'),
  vorrat: svg('<path d="M21 8v13H3V8"/><rect x="1" y="3" width="22" height="5"/><path d="M10 12h4"/>'),
  menue: svg('<path d="M3 6h18M3 12h18M3 18h18"/>'),
};

export const BEREICHE = ['einkaufen', 'finanzen', 'muell', 'todo', 'vorrat', 'menue'];

// Stift und Mülleimer (Abteilungsliste), Ordner mit Pfeilen (Griff im Rundgang: „in andere Abteilung“)
const zeichnung = inhalt => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inhalt}</svg>`;
export const STIFT = zeichnung('<path d="M17 3a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5z"/>');
export const ZURUECK = zeichnung('<path d="M9 14 4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>');
export const EIMER = zeichnung('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>');
export const ABTGRIFF = zeichnung('<path d="M1.5 7.5A1.5 1.5 0 0 1 3 6h3l2 2h5a1.5 1.5 0 0 1 1.500 1.5v7A1.5 1.5 0 0 1 13 18H3a1.5 1.5 0 0 1-1.500-1.500z"/><path d="M19.500 5v14M17 7.500 19.500 5 22 7.500M17 16.500 19.500 19 22 16.500"/>');
