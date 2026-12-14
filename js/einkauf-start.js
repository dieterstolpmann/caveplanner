// Ausgangszustand der Einkaufsseite beim allerersten Öffnen: drei Beispiel-Listen mit etwas Inhalt zum Ausprobieren.
import { leererZustand, neueListe, neuerBlock, fuegeHinzu, importiereKatalog, setzeAbteilung, FARBEN } from './einkauf.js';
import { STARTKATALOG } from './einkauf-start-daten.js';

export function startZustand() {
  const z = leererZustand();
  importiereKatalog(z, STARTKATALOG.map(([name, abt]) => ({ name, abt })));
  const e = neueListe(z, { name: 'Einkauf', farbe: FARBEN[0], schema: 'supermarkt' });
  const bau = neueListe(z, { name: 'Baumarkt', farbe: FARBEN[2], schema: 'baumarkt' });
  neueListe(z, { name: 'Wochenmarkt', farbe: FARBEN[1], schema: 'supermarkt' });
  z.aktiv = e.id;
  for (const t of ['2 Milch', 'Brot', 'Bananen', 'Käse 300 g', 'Butter']) fuegeHinzu(z, e, t);
  const weih = neuerBlock(e, 'Weihnachten');
  const fondue = neuerBlock(e, 'Fondue', weih.id);
  for (const t of ['Käse 1 kg', 'Gans', 'Rotkohl']) fuegeHinzu(z, e, t, weih.id);
  for (const t of ['Spiritus', 'Champignons']) fuegeHinzu(z, e, t, fondue.id);
  e.eintraege.find(x => x.name === 'Käse' && !x.block).notiz = 'Edeka';
  for (const [t, abt] of [['Schrauben 50 Stück', 'eisenwaren'], ['Dübel', 'eisenwaren'], ['Wandfarbe', 'farben'], ['Schleifpapier', 'werkzeug']]) {
    const r = fuegeHinzu(z, bau, t);
    setzeAbteilung(z, r.eintrag.name, abt);
  }
  return z;
}

// Ausgangszustand für die gemeinsame Datenbank: nur die allgemeine Vorgabenliste und eine leere Liste „Einkauf“ (keine Beispieleinträge)
export function startCloud(ich = '') {
  const z = leererZustand();
  z.ich = ich;
  importiereKatalog(z, STARTKATALOG.map(([name, abt]) => ({ name, abt })));
  const l = neueListe(z, { name: 'Einkauf', farbe: FARBEN[0], schema: 'supermarkt' });
  z.aktiv = l.id;
  return z;
}
