// Wählt die Datenablage: gemeinsame Datenbank (Firebase, mit Google-Anmeldung) oder nur dieses Gerät.
// Gemerkt wird die Wahl pro Gerät. Mit ?modus=lokal bzw. ?modus=cloud in der Adresse lässt sie sich setzen (z. B. für Tests).
import { FIREBASE_CONFIG } from './firebase-config.js';

const KEY = 'cave.modus';
const gewuenscht = new URLSearchParams(location.search).get('modus');
if (gewuenscht === 'lokal' || gewuenscht === 'cloud') {
  localStorage.setItem(KEY, gewuenscht);
  history.replaceState(history.state, '', location.pathname); // Parameter wieder entfernen, sonst überstimmt er spätere Umschaltungen
}

export const setzeModus = m => localStorage.setItem(KEY, m);
export const modus = FIREBASE_CONFIG && (localStorage.getItem(KEY) ?? 'cloud') === 'cloud' ? 'cloud' : 'lokal';

const modul = await (modus === 'cloud' ? import('./speicher-cloud.js') : import('./speicher-lokal.js'));
export const speicher = modul.speicher;
