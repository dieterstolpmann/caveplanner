// Hilfe zur gerade offenen Seite (Fragezeichen oben). Die Texte sind dieselben wie unter Menü → Hilfe (js/lang/hilfe.js).
import { t } from './i18n.js';

export function zeigeSeitenhilfe(bereich) {
  const teil = bereich === 'menue' ? 'allgemein' : bereich;
  let d = document.querySelector('#seitenhilfe');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'seitenhilfe';
    document.body.append(d);
  }
  if (d.open) return;
  d.innerHTML = `<h2>${t('hilfe.titel')}: ${t('hilfe.kopf.' + teil)}</h2><div class="hilfetext">${t('hilfe.text.' + teil)}</div>
    <div class="knoepfe"><button type="button" class="prim" data-z>${t('app.schliessen')}</button></div>`;
  d.onclick = ev => { if (ev.target.closest('[data-z], [data-anleitung]')) d.close(); };
  d.showModal();
  d.scrollTop = 0;
}
