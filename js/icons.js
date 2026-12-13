// Symbole der Hauptnavigation als einfache Linien-Grafiken (SVG, Farbe folgt dem Text).
// Gestaltung im Stil von Feather Icons (MIT-Lizenz, feathericons.com) – vor einer Veröffentlichung in die
// Lizenzhinweise aufnehmen (siehe README).
const svg = inhalt =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inhalt}</svg>`;

export const ICONS = {
  einkaufen: svg('<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>'),
  finanzen: svg('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>'),
  muell: svg('<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
  pinnwand: svg('<path d="M12 17v5"/><path d="M9 3h6l-1 7 3 3v2H7v-2l3-3z"/>'),
  menue: svg('<path d="M3 6h18M3 12h18M3 18h18"/>'),
};

export const BEREICHE = ['einkaufen', 'finanzen', 'muell', 'pinnwand', 'menue'];
