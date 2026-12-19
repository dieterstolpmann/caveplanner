// Ausgangszustand der Einkaufsseite beim allerersten Öffnen: drei Beispiel-Listen mit etwas Inhalt zum Ausprobieren.
import { leererZustand, neueListe, neuerBlock, fuegeHinzu, importiereKatalog, setzeAbteilung, FARBEN } from './einkauf.js';
import { STARTKATALOG, STARTKATALOG_EN } from './einkauf-start-daten.js';
import { t, sprache } from './i18n.js';

const katalog = () => (sprache() === 'de' ? STARTKATALOG : STARTKATALOG_EN).map(([name, abt]) => ({ name, abt }));
// Beispiel-Inhalt zum Ausprobieren (nur auf diesem Gerät)
const BEISPIEL = {
  de: { liste: ['2 Milch', 'Brot', 'Bananen', 'Käse 300 g', 'Butter'], gruppe: 'Weihnachten', unter: 'Fondue', inGruppe: ['Käse 1 kg', 'Gans', 'Rotkohl'], inUnter: ['Spiritus', 'Champignons'], notizAn: 'Käse', notiz: 'Edeka', bau: [['Schrauben 50 Stück', 'eisenwaren'], ['Dübel', 'eisenwaren'], ['Wandfarbe', 'farben'], ['Schleifpapier', 'werkzeug']] },
  en: { liste: ['2 Milk', 'Bread', 'Bananas', 'Cheese 300 g', 'Butter'], gruppe: 'Christmas', unter: 'Fondue', inGruppe: ['Cheese 1 kg', 'Goose', 'Red cabbage'], inUnter: ['Spirit burner fuel', 'Mushrooms'], notizAn: 'Cheese', notiz: 'Aldi', bau: [['Screws 50 pieces', 'eisenwaren'], ['Wall plugs', 'eisenwaren'], ['Wall paint', 'farben'], ['Sandpaper', 'werkzeug']] },
};

export function startZustand() {
  const z = leererZustand();
  const b = BEISPIEL[sprache()] ?? BEISPIEL.en;
  importiereKatalog(z, katalog());
  z.laeden[0].name = t('einkauf.start.laden');
  const e = neueListe(z, { name: t('einkauf.start.einkauf'), farbe: FARBEN[0], schema: 'supermarkt' });
  const bau = neueListe(z, { name: t('einkauf.start.baumarkt'), farbe: FARBEN[2], schema: 'baumarkt' });
  neueListe(z, { name: t('einkauf.start.wochenmarkt'), farbe: FARBEN[1], schema: 'supermarkt' });
  z.aktiv = e.id;
  for (const text of b.liste) fuegeHinzu(z, e, text);
  const gruppe = neuerBlock(e, b.gruppe);
  const unter = neuerBlock(e, b.unter, gruppe.id);
  for (const text of b.inGruppe) fuegeHinzu(z, e, text, gruppe.id);
  for (const text of b.inUnter) fuegeHinzu(z, e, text, unter.id);
  e.eintraege.find(x => x.name === b.notizAn && !x.block).notiz = b.notiz;
  for (const [text, abt] of b.bau) {
    const r = fuegeHinzu(z, bau, text);
    setzeAbteilung(z, r.eintrag.name, abt);
  }
  return z;
}

// Ausgangszustand für die gemeinsame Datenbank: nur die allgemeine Vorgabenliste und eine leere Einkaufsliste (keine Beispieleinträge)
export function startCloud(ich = '') {
  const z = leererZustand();
  z.ich = ich;
  importiereKatalog(z, katalog());
  z.laeden[0].name = t('einkauf.start.laden');
  const l = neueListe(z, { name: t('einkauf.start.einkauf'), farbe: FARBEN[0], schema: 'supermarkt' });
  z.aktiv = l.id;
  return z;
}
