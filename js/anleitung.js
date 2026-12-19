// Anleitung „Eigenen Haushalt einrichten“: Fenster mit allen Schritten und Knopf zum Kopieren der Sicherheitsregeln.
// Öffnet sich von selbst in einer fremden Kopie (installation.js) oder mit ?einrichten=an in der Adresse.
import { t, sprachKnoepfe } from './i18n.js';
import { FREMDE_KOPIE } from './installation.js';

const GESEHEN = 'cave.anleitung.gesehen';
const PLATZHALTER = 'DEINE-ADRESSE@gmail.com';

// Ein Zuhörer für alle Links zur Anleitung (Anmeldeseite, Menü, „Über die App“)
document.addEventListener('click', ev => { if (ev.target.closest('[data-anleitung]')) oeffneAnleitung(); });

export function oeffneAnleitung() {
  let d = document.querySelector('#anleitung');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'anleitung';
    document.body.append(d);
  }
  if (d.open) return Promise.resolve();
  const zu = t(FREMDE_KOPIE ? 'anleitung.lokal' : 'anleitung.schliessen');
  d.innerHTML = `${sprachKnoepfe()}<h2>${t('anleitung.titel')}</h2><div class="hilfetext">${t('anleitung.text')}</div>
    <div class="knoepfe"><button type="button" class="prim" data-z>${zu}</button></div>`;
  // Die Regeln schon jetzt laden: Kopieren muss direkt auf den Tipp folgen, sonst verweigert es der Browser.
  let regeln = '';
  fetch('firestore.rules').then(r => (r.ok ? r.text() : '')).then(x => { regeln = x; }).catch(() => {});
  d.onclick = async ev => {
    if (ev.target.closest('[data-z]')) return d.close();
    if (!ev.target.closest('[data-regeln]')) return;
    const feld = d.querySelector('#anMail'), meldung = d.querySelector('#anMeldung'), kasten = d.querySelector('#anRegeln');
    const mail = feld.value.trim().toLowerCase();
    if (!/^[^\s@'\\]+@[^\s@'\\]+\.[^\s@'\\]+$/.test(mail)) { meldung.textContent = t('anleitung.fehlerMail'); return; }
    if (!regeln) { meldung.textContent = t('anleitung.fehlerRegeln'); return; }
    const fertig = regeln.replace(PLATZHALTER, () => mail);
    try { await navigator.clipboard.writeText(fertig); meldung.textContent = t('anleitung.kopiert'); }
    catch { kasten.hidden = false; kasten.value = fertig; kasten.select(); meldung.textContent = t('anleitung.vonHand'); }
  };
  d.showModal();
  d.scrollTop = 0;
  return new Promise(fertig => {
    d.onclose = () => {
      if (FREMDE_KOPIE) localStorage.setItem(GESEHEN, '1');
      fertig();
    };
  });
}

// Beim Start: in einer fremden Kopie einmal, mit ?einrichten=an immer.
export function anleitungBeimStart() {
  const gewuenscht = new URLSearchParams(location.search).get('einrichten') === 'an';
  return gewuenscht || (FREMDE_KOPIE && !localStorage.getItem(GESEHEN)) ? oeffneAnleitung() : Promise.resolve();
}
