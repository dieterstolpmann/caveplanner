// Wählt die Datenablage: gemeinsame Datenbank (Firebase, mit Google-Anmeldung) oder nur dieses Gerät.
// Gemerkt wird die Wahl pro Gerät. Mit ?modus=lokal bzw. ?modus=cloud in der Adresse lässt sie sich setzen (z. B. für Tests).
import { FIREBASE_CONFIG } from './firebase-config.js';
import { FREMDE_KOPIE } from './installation.js';

const KEY = 'cave.modus';
const gewuenscht = new URLSearchParams(location.search).get('modus');
if (gewuenscht === 'lokal' || gewuenscht === 'cloud') {
  localStorage.setItem(KEY, gewuenscht);
  const p = new URLSearchParams(location.search); p.delete('modus'); // nur „modus“ entfernen, sonst überstimmt er spätere Umschaltungen; andere Schalter (eingabe, splash) bleiben
  history.replaceState(history.state, '', location.pathname + (p.size ? '?' + p : ''));
}

export const setzeModus = m => localStorage.setItem(KEY, m);
export const modus = FIREBASE_CONFIG && !FREMDE_KOPIE && (localStorage.getItem(KEY) ?? 'cloud') === 'cloud' ? 'cloud' : 'lokal';

const modul = await (modus === 'cloud' ? import('./speicher-cloud.js') : import('./speicher-lokal.js'));
export const speicher = modul.speicher;
