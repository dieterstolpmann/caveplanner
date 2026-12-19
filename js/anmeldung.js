// Erster Start und Anmeldung: Namen erfragen, „wer bist du“, Anmeldeseite für die gemeinsame Datenbank.
import { t, sprachKnoepfe } from './i18n.js';
import { speicher, modus, setzeModus } from './speicher.js';
import { ICH_KEY, $, esc, dlg, S, FT, ich, setzeIch, zeichne, personenIds, sicherungEinlesen } from './gemeinsam.js';
import { neuePerson } from './haushalt.js';
import { datenschutzAnmeldung } from './info.js';

// Erster Start: nach den Namen im Haushalt fragen (oder eine Sicherung einspielen). Gibt true zurück, wenn der Dialog offen ist.
export function einrichtung() {
  if (S.personen.length) return false;
  dlg.innerHTML = `${sprachKnoepfe()}<h2>${esc(t('app.start.titel'))}</h2><p class="hinweis">${esc(t(modus === 'cloud' ? 'app.mockupHinweisCloud' : 'app.mockupHinweis'))}</p><p>${esc(t('app.start.text'))}</p>
    <label for="eNamen">${esc(t('app.start.namen'))}</label>
    <input id="eNamen" placeholder="${esc(t('app.start.beispiel'))}" autocomplete="off" enterkeyhint="done">
    <p id="fehler" class="fehler" role="alert"></p>
    <div class="knoepfe"><button type="button" class="sek" data-f="sicherung">${esc(t('app.start.sicherung'))}</button>
    <button type="button" class="prim" data-f="los">${esc(t('app.start.los'))}</button></div>
    <input type="file" id="dateiStart" accept=".json,application/json" hidden>`;
  dlg.oninput = null;
  dlg.onchange = async ev => {
    if (ev.target.id === 'dateiStart' && ev.target.files[0]) {
      await sicherungEinlesen(ev.target.files[0]);
      if (S.personen.length) abschlussEinrichtung();
    }
  };
  dlg.onclick = async ev => {
    const f = ev.target.closest('[data-f]')?.dataset.f;
    if (f === 'sicherung') return $('#dateiStart').click();
    if (f !== 'los') return;
    const namen = [...new Set($('#eNamen').value.split(/[,;\n]/).map(x => x.trim()).filter(Boolean))].slice(0, 8);
    if (!namen.length) { $('#fehler').textContent = t('app.start.fehler'); return; }
    const personen = [];
    for (const n of namen) personen.push(neuePerson(n, personen));
    await speicher.setzeEinstellungen({ personen });
    abschlussEinrichtung();
  };
  dlg.onkeydown = ev => { if (ev.key === 'Enter' && ev.target.id === 'eNamen') $('[data-f="los"]').click(); };
  // Ohne Namen geht nichts: Schließen (z. B. mit Esc) öffnet den Dialog wieder
  dlg.oncancel = ev => ev.preventDefault();
  dlg.onclose = () => { if (!S.personen.length) einrichtung(); };
  dlg.showModal();
  return true;
}
export function abschlussEinrichtung() {
  dlg.oncancel = null; dlg.onclose = null; dlg.onkeydown = null; dlg.onclick = null; dlg.onchange = null;
  if (dlg.open) dlg.close();
  ichAbfragen();
}

// Google-Konto und Person fest verbinden (nur gemeinsame Datenbank, nie im Testmodus)
export function verbindePerson(person) {
  if (!FT && personenIds().includes(person)) speicher.beanspruchePerson?.(person);
}

export function ichAbfragen() {
  if (ich && personenIds().includes(ich)) { verbindePerson(ich); return; }
  const fest = modus === 'cloud' && !speicher.meinePerson();
  const d = $('#bestaetigung');
  d.innerHTML = `<form method="dialog"><h2>${esc(t('app.ich.titel'))}</h2><p>${esc(t('app.ich.text'))}</p>${fest ? `<p class="leise">${esc(t('app.ich.fest'))}</p>` : ''}
    <div class="chips">${S.personen.map(p => `<button class="chip" value="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div></form>`;
  d.onclose = () => {
    if (d.returnValue) { setzeIch(d.returnValue); localStorage.setItem(ICH_KEY, ich); verbindePerson(ich); zeichne(); }
  };
  d.returnValue = '';
  d.showModal();
}

// ---------- Start: Anmeldung (nur mit gemeinsamer Datenbank) ----------

// Zeigt statt der App eine Anmeldeseite und wartet, bis es klappt (oder man auf „nur lokal“ umstellt).
export function anmeldeSeite(status) {
  document.body.classList.add('anmeldung');
  const nutzer = speicher.benutzer();
  const texte = {
    anmelden: [t('app.login.text'), 'anmelden'],
    verboten: [t('app.login.verboten', { email: nutzer?.email ?? '?' }), 'anderes'],
    fehler: [t('app.login.fehler'), 'nochmal'],
  }[status];
  $('#inhalt').innerHTML = `<section class="karte login">${sprachKnoepfe()}<img src="icon-192.png" alt="" width="96" height="96">
    <h2>${esc(t('app.start.titel'))}</h2><p class="slogan">${esc(t('app.slogan'))}</p>
    <p class="hinweis">${esc(t(modus === 'cloud' ? 'app.mockupHinweisCloud' : 'app.mockupHinweis'))}</p><p>${esc(texte[0])}</p>
    <button class="prim breit" data-l="${texte[1]}">${esc(t(texte[1] === 'anmelden' ? 'app.login.google' : texte[1] === 'anderes' ? 'app.login.anderes' : 'app.login.nochmal'))}</button>
    <button class="sek breit" data-l="lokal">${esc(t('app.login.lokal'))}</button>
    ${datenschutzAnmeldung()}
    <button type="button" class="linkknopf" data-anleitung>${esc(t('anleitung.link'))}</button></section>`;
  return new Promise(fertig => {
    $('#inhalt').onclick = async ev => {
      const knopf = ev.target.closest('[data-l]');
      if (!knopf) return;
      $('#inhalt').onclick = null;
      const was = knopf.dataset.l;
      if (was === 'lokal') { setzeModus('lokal'); location.reload(); return; }
      if (was === 'nochmal') { fertig(await speicher.init()); return; }
      if (was === 'anderes') { await speicher.abmelden(); location.reload(); return; }
      fertig(await speicher.anmelden()); // direkt aus dem Klick, sonst blockiert der Browser das Anmelde-Fenster
    };
  });
}
