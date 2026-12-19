// Menü-Seite: Hilfe, Allgemeines, darunter je Baustein dessen Einstellungen, ganz unten der Debug Mode.
import { t, SPRACHEN, sprache, setzeSprache } from './i18n.js';
import { speicher, modus } from './speicher.js';
import { setzeDebug } from './debug.js';
import { setzeTestIch } from './finanz-test.js';
import {
  ICH_KEY, $, esc, S, FT, ladeS, ich, setzeIch, festeWahl, zeichne, aufgeklappt, bestaetige,
  sicherungExportieren, sicherungEinlesen,
} from './gemeinsam.js';
import { festePerson, kontoKarte, haushaltKarte, haushaltAktionen, haushaltAenderung } from './haushalt.js';
import { einrichtung, verbindePerson } from './anmeldung.js';
import { BAUSTEINE } from './bausteine.js';
import { testGemerkt, testVerwerfen } from './testmodus.js';
import { infoKarte } from './info.js';

const blockTitel = schluessel => `<h2 class="menueblock">${esc(t(schluessel))}</h2>`;

// Hilfe: ein Abschnitt je Teilbereich (Texte in js/lang/hilfe.js, dort mit einfachem HTML)
const HILFE = ['allgemein', 'finanzen', 'einkaufen', 'muell', 'todo', 'vorrat', 'eigen'];
const hilfeKarte = () => `<section class="karte hilfe"><h2>${esc(t('hilfe.titel'))}</h2>${HILFE.map(x =>
  `<details data-auf="hilfe-${x}"${aufgeklappt.has('hilfe-' + x) ? ' open' : ''}><summary>${esc(t('hilfe.kopf.' + x))}</summary><div class="hilfetext">${t('hilfe.text.' + x)}</div></details>`).join('')}</section>`;

export function zeichneEinstellungen() {
  let html = `<section class="karte menuekopf"><img src="icon-192.png" alt="" width="64" height="64"><div><b>${esc(t('app.name'))} <span class="mockup">${esc(t('app.mockup'))}</span></b><span class="leise">${esc(t('app.slogan'))}</span></div></section>`;
  html += `<p class="hinweis">${esc(t(modus === 'cloud' ? 'app.mockupHinweisCloud' : 'app.mockupHinweis'))}</p>`;
  // Sprache ganz oben: wer die App nicht lesen kann, findet sie so sofort
  if (SPRACHEN.length > 1) {
    html += `<section class="karte"><h2>${esc(t('app.es.sprache'))}</h2><select id="sprachWahl">${SPRACHEN.map(s => `<option value="${s.code}" ${s.code === sprache() ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></section>`;
  }
  html += hilfeKarte();

  html += blockTitel('app.es.blockAllgemein');
  html += kontoKarte();
  html += haushaltKarte();
  if (!festePerson()) {
    const test = !!FT || (modus === 'cloud' && speicher.debug() && S.testmodus); // Wahl nur zum Testen möglich → rot
    html += `<section class="karte${test ? ' testfkt' : ''}"><h2>${esc(t('app.es.ich'))}</h2>
    <p class="leise">${esc(t('app.es.ichHinweis'))}</p>
    <select id="ichWahl"><option value="">–</option>${S.personen.map(p => `<option value="${esc(p.id)}" ${p.id === ich ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></section>`;
  }
  // Die gemeinsamen Daten darf niemand im Ganzen ersetzen oder löschen; im Testmodus träfe es die echten
  const gesperrt = modus === 'cloud' || !!FT;
  html += `<section class="karte"><h2>${esc(t('app.es.daten'))}</h2><p class="leise">${esc(t('app.es.datenHinweis'))}</p>
    <button class="sek breit" data-aktion="sicherung-export">${esc(t('app.es.sicherungExport'))}</button>
    <button class="sek breit" data-aktion="sicherung-import" ${gesperrt ? 'disabled' : ''}>${esc(t('app.es.sicherungImport'))}</button>
    <button class="gefahr breit" data-aktion="alles-loeschen" ${gesperrt ? 'disabled' : ''}>${esc(t('app.es.allesLoeschen'))}</button>
    <input type="file" id="dateiSicherung" accept=".json,application/json" hidden>${modus === 'cloud' ? `<p class="leise">${esc(t('app.es.gesperrtCloud'))}</p>`
      : FT ? `<p class="leise testfkt">${esc(t('app.ftest.gesperrt'))}</p>` : ''}</section>`;

  for (const b of BAUSTEINE) { const inhalt = b.einstellungen?.(); if (inhalt) html += blockTitel(b.block) + inhalt; }

  html += blockTitel('info.block') + infoKarte();

  html += `<p class="leise mitte">${esc(t('app.es.version', { version: self.APP_VERSION ?? '?' }))} · ${esc(t(modus === 'cloud' ? 'app.es.prototypCloud' : 'app.es.prototyp'))}</p>`;
  if (speicher.testkonto()) {
    html += `<section class="karte"><label class="schalter"><input type="checkbox" id="debugModus" ${speicher.debug() ? 'checked' : ''}> ${esc(t('app.debug.titel'))}</label>
      <p class="leise">${esc(t('app.debug.hinweis'))}</p></section>`;
  }
  return html;
}

async function debugSchalten(an) {
  if (!an && testGemerkt()
    && !(await bestaetige(t('app.debug.ausTitel'), `<p>${esc(t('app.debug.ausText'))}</p>`, t('app.debug.ausJa')))) { zeichne(); return; }
  if (!an) testVerwerfen(); // solange der Debug Mode noch an ist
  setzeDebug(an);
  ladeS(); festeWahl();
  zeichne();
}

export const menueAktionen = {
  ...haushaltAktionen,
  'sicherung-import': () => { if (modus !== 'cloud') $('#dateiSicherung').click(); },
  'sicherung-export': () => sicherungExportieren(),
  'alles-loeschen': async () => {
    if (FT || modus === 'cloud') return;
    if (await bestaetige(t('app.es.allesLoeschenTitel'), `<p>${esc(t('app.es.allesLoeschenText'))}</p>`, t('app.es.allesLoeschenOk'), true)) { await speicher.ersetzeAlles(null); einrichtung(); }
  },
};

export async function menueAenderung(el) {
  if (el.id === 'ichWahl') {
    setzeIch(el.value || null);
    if (FT) setzeTestIch(ich); else if (ich) localStorage.setItem(ICH_KEY, ich); else localStorage.removeItem(ICH_KEY);
    verbindePerson(ich);
    zeichne();
  }
  else if (el.id === 'debugModus') await debugSchalten(el.checked);
  else if (el.id === 'testmodus') await speicher.setzeEinstellungen({ testmodus: el.checked });
  else if (el.id === 'sprachWahl') setzeSprache(el.value);
  else if (el.id === 'dateiSicherung' && el.files[0] && modus !== 'cloud') { await sicherungEinlesen(el.files[0]); el.value = ''; }
  else await haushaltAenderung(el);
}
