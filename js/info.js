// „Über die App“: aufklappbare Abschnitte im Menü; der Datenschutz steht zusätzlich auf der Anmeldeseite.
import { t } from './i18n.js';
import { esc, aufgeklappt } from './gemeinsam.js';
import { URSPRUNG } from './installation.js';

const abschnitt = x => `<details data-auf="info-${x}"${aufgeklappt.has('info-' + x) ? ' open' : ''}><summary>${esc(t(`info.${x}.titel`))}</summary><div class="hilfetext">${t(`info.${x}.text`, { ort: t(URSPRUNG ? 'info.ort.ursprung' : 'info.ort.fremd') })}</div></details>`;

export const infoKarte = () => `<section class="karte hilfe">${['ueber', 'quellen', 'datenschutz'].map(abschnitt).join('')}<button type="button" class="linkknopf" data-anleitung>${esc(t('anleitung.link'))}</button></section>`;

export const datenschutzAnmeldung = () => `<div class="hilfe">${abschnitt('datenschutz')}</div>`;
