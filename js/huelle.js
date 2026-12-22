// Android-Hülle: welche Version steckt in der App, und gibt es eine neuere? Nur in der Android-App; im Browser tut dieser Teil nichts.
// Die Hülle trägt ihre Nummer im Namen des Browsers ein („CAVEplanner-Android/1.1“; die erste Hülle 1.0 hatte noch keine Nummer).
// Die neueste Hüllen-Version steht im GitHub-Release „android-<Nummer>“ (Datei immer CAVEplanner.apk). Geprüft wird höchstens einmal am Tag.
import { t } from './i18n.js';

export const APK_LINK = 'https://github.com/dieterstolpmann/caveplanner/releases/latest/download/CAVEplanner.apk';
const API = 'https://api.github.com/repos/dieterstolpmann/caveplanner/releases/latest';
const KEY = 'cave.huelle.v1'; // { geprueft: ms, neu: '1.1'|null, spaeter: ms }
const TAG = 24 * 3600 * 1000;
const SPAETER = 3 * TAG; // „Später“ blendet den Hinweis so lange aus

const nativ = () => !!(window.Capacitor?.isNativePlatform?.());

// Aus dem Browser-Namen: Nummer der Hülle ('1.0' auch ohne Nummer), null außerhalb der App
export function huelleVersion(ua = navigator.userAgent) {
  const m = /CAVEplanner-Android(?:\/(\d+(?:\.\d+)?))?/.exec(ua);
  return m ? m[1] ?? '1.0' : null;
}

// 1 wenn a neuer ist als b, 0 gleich, -1 älter ('1.10' ist neuer als '1.9')
export function vergleiche(a, b) {
  const x = String(a).split('.').map(Number); const y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// Aus dem Namen eines Releases ('android-1.1') die Nummer, sonst null
export const tagVersion = tag => /^android-(\d+(?:\.\d+)?)$/.exec(String(tag ?? ''))?.[1] ?? null;

const lese = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const schreibe = teil => { try { localStorage.setItem(KEY, JSON.stringify({ ...lese(), ...teil })); } catch { /* Speicher voll */ } };

// Soll der Hinweis gerade stehen? (zeigt 'neu' auf eine neuere Version als 'meine', und ist er nicht weggeklickt)
export const zeigeHinweis = (z, meine, jetzt = Date.now()) => !!(z.neu && meine && vergleiche(z.neu, meine) > 0 && jetzt >= (z.spaeter ?? 0));

export function updateHinweis() {
  const z = lese();
  if (!nativ() || !zeigeHinweis(z, huelleVersion())) return '';
  return `<div class="huelle-hinweis"><button type="button" class="mu-hinweis" data-aktion="huelle-laden"><span aria-hidden="true">⬇</span><span>${
    t('huelle.hinweis', { neu: z.neu })}</span></button><button type="button" class="sek klein" data-aktion="huelle-spaeter">${t('huelle.spaeter')}</button></div>`;
}

let neuMalen = () => {};
export const setzeNeuMalen = f => { neuMalen = f; };

// Fragt GitHub nach der neuesten Hülle, höchstens einmal am Tag. Ohne Netz oder bei Fehlern passiert nichts, morgen wieder.
export async function pruefeUpdate() {
  if (!nativ() || Date.now() - (lese().geprueft ?? 0) < TAG) return;
  try {
    const r = await fetch(API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;
    schreibe({ geprueft: Date.now(), neu: tagVersion((await r.json()).tag_name) });
    neuMalen();
  } catch { /* offline */ }
}

export const huelleAktionen = {
  'huelle-laden': () => { window.open(APK_LINK, '_blank'); },
  'huelle-spaeter': () => { schreibe({ spaeter: Date.now() + SPAETER }); neuMalen(); },
};
