// „Weitere Apps“ im Menü: ein einziger Eintrag „Alle Apps“, der auf die Übersichtsseite aller Apps der CAVE-Familie führt.
// Die einzelnen Apps stehen bewusst nicht hier: Kommt eine neue App dazu, braucht diese App keine Änderung (die Liste pflegt nur die Übersichtsseite).
// Texte: js/lang/familie.js (de und en).
import { t } from './i18n.js';
import { esc } from './gemeinsam.js';

const ALLE_APPS = 'https://dieterstolpmann.github.io/';
const RASTER = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';

export const familieKarte = () => `<section class="karte"><div class="fam">
  <span class="fam-bild fam-alle">${RASTER}</span>
  <span class="fam-text"><b>${esc(t('familie.alle.name'))}</b><small>${esc(t('familie.alle.text'))}</small>
  <span class="fam-links"><a class="knopf" href="${ALLE_APPS}" target="_blank" rel="noopener">${esc(t('familie.alle.link'))}</a></span></span></div></section>`;
