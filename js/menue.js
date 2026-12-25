// Menü-Seite als kompakte Liste (wie in der Wetter-App): oben Sprache und Hilfe, dann Allgemeines, je Baustein eine Zeile,
// „Über die App“, „Weitere Apps“, ganz unten der Debug Mode. Nur wenn der an ist, erscheinen darunter die Optionen des Testkontos.
import { t, SPRACHEN, sprache, setzeSprache, namenListe } from './i18n.js';
import { speicher, modus } from './speicher.js';
import { setzeDebug } from './debug.js';
import { setzeTestIch } from './finanz-test.js';
import {
  ICH_KEY, $, esc, S, FT, ladeS, ich, setzeIch, festeWahl, zeichne, aufgeklappt, bestaetige,
  sicherungExportieren, sicherungEinlesen,
} from './gemeinsam.js';
import { festePerson, kontoKarte, debugOptionen, haushaltKarte, haushaltAktionen, haushaltAenderung } from './haushalt.js';
import { einrichtung, verbindePerson } from './anmeldung.js';
import { BAUSTEINE } from './bausteine.js';
import { testGemerkt, testVerwerfen } from './testmodus.js';
import { infoKarte } from './info.js';
import { familieKarte } from './familie.js';
import { nativ, meldungenKarte, meldungenAenderung, meldungenTest } from './meldungen.js';

const blockTitel = schluessel => `<h2 class="menueblock">${esc(t(schluessel))}</h2>`;

// Hilfe: ein Abschnitt je Teilbereich (Texte in js/lang/hilfe.js, dort mit einfachem HTML)
const HILFE = ['allgemein', 'finanzen', 'einkaufen', 'muell', 'todo', 'vorrat', 'android', 'eigen'];
// Der Abschnitt „Android-App“ erscheint nur auf Android-Geräten (im Browser mit Download, in der App selbst mit den Hinweisen zur App)
const hilfeSichtbar = x => x !== 'android' || nativ() || /Android/i.test(navigator.userAgent);
const hilfeTextSchluessel = x => 'hilfe.text.' + x + (x === 'android' && nativ() ? 'App' : '');
const hilfeKarte = () => `<section class="karte hilfe">${HILFE.filter(hilfeSichtbar).map(x =>
  `<details data-auf="hilfe-${x}"${aufgeklappt.has('hilfe-' + x) ? ' open' : ''}><summary>${esc(t('hilfe.kopf.' + x))}</summary><div class="hilfetext">${t(hilfeTextSchluessel(x))}</div></details>`).join('')}</section>`;

// Eine Menüzeile: Symbol, Titel, kurze Erklärung; der Inhalt klappt beim Antippen auf (und bleibt beim Neuzeichnen offen).
const zeile = (id, symbol, titel, unter, inhalt) => `<details class="menuezeile" data-zeile="${id}" data-auf="menue-${id}"${aufgeklappt.has('menue-' + id) ? ' open' : ''}>
  <summary><span class="mz-symbol" aria-hidden="true">${symbol}</span><span class="mz-text"><b>${esc(titel)}</b><small>${esc(unter)}</small></span></summary>
  <div class="mz-inhalt">${inhalt}</div></details>`;
const SYMBOLE = { finanzen: '💰', einkaufen: '🛒', muell: '🗑️', todo: '✅', vorrat: '🥫' };

// „Ich bin“: wer an diesem Gerät handelt (nicht nötig, wenn das Konto die Person fest bestimmt)
function ichKarte() {
  const test = !!FT || (modus === 'cloud' && speicher.debug() && S.testmodus); // Wahl nur zum Testen möglich → rot
  return `<section class="karte${test ? ' testfkt' : ''}"><h2>${esc(t('app.es.ich'))}</h2>
    <p class="leise">${esc(t('app.es.ichHinweis'))}</p>
    <select id="ichWahl"><option value="">–</option>${S.personen.map(p => `<option value="${esc(p.id)}" ${p.id === ich ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></section>`;
}

function datenKarte() {
  // Die gemeinsamen Daten darf niemand im Ganzen ersetzen oder löschen; im Testmodus träfe es die echten
  const gesperrt = modus === 'cloud' || !!FT;
  return `<section class="karte"><p class="leise">${esc(t('app.es.datenHinweis'))}</p>
    <button class="sek breit" data-aktion="sicherung-export">${esc(t('app.es.sicherungExport'))}</button>
    <button class="sek breit" data-aktion="sicherung-import" ${gesperrt ? 'disabled' : ''}>${esc(t('app.es.sicherungImport'))}</button>
    <button class="gefahr breit" data-aktion="alles-loeschen" ${gesperrt ? 'disabled' : ''}>${esc(t('app.es.allesLoeschen'))}</button>
    <input type="file" id="dateiSicherung" accept=".json,application/json" hidden>${modus === 'cloud' ? `<p class="leise">${esc(t('app.es.gesperrtCloud'))}</p>`
      : FT ? `<p class="leise testfkt">${esc(t('app.ftest.gesperrt'))}</p>` : ''}</section>`;
}

export function zeichneEinstellungen() {
  let html = `<section class="karte menuekopf"><img src="icon-192.png" alt="" width="64" height="64"><div><b>${esc(t('app.name'))}</b><span class="leise">${esc(t('app.slogan'))}</span></div></section>`;
  // Sprache ganz oben: wer die App nicht lesen kann, findet sie so sofort
  if (SPRACHEN.length > 1) {
    html += `<label class="menuezeile mz-sprache"><span class="mz-symbol" aria-hidden="true">🌐</span><span class="mz-text"><b>${esc(t('app.es.sprache'))}</b></span><select id="sprachWahl">${SPRACHEN.map(s => `<option value="${s.code}" ${s.code === sprache() ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`;
  }
  html += zeile('hilfe', '❓', t('hilfe.titel'), t('app.menu.hilfe'), hilfeKarte());

  // In der Datenbank mit Debug Mode wandert „Ich bin“ zu den Debug-Optionen ganz unten
  const ichWaehlen = !festePerson(), ichUnten = modus === 'cloud' && speicher.debug();
  html += blockTitel('app.es.blockAllgemein');
  html += zeile('bewohner', '👥', t('app.hh.titel', { anzahl: S.personen.length }), namenListe(S.personen.map(p => p.name)),
    haushaltKarte() + (ichWaehlen && !ichUnten ? ichKarte() : ''));
  html += zeile('konto', '🔑', t('app.konto.titel'), modus === 'cloud' ? speicher.benutzer()?.email ?? '?' : t('app.menu.nurGeraet'), kontoKarte());
  html += zeile('daten', '💾', t('app.es.daten'), t('app.menu.daten'), datenKarte());
  if (nativ()) html += zeile('meldungen', '🔔', t('meldungen.block'), t('meldungen.unter'), meldungenKarte());

  html += blockTitel('app.menu.bereiche');
  for (const b of BAUSTEINE) {
    const inhalt = b.einstellungen?.();
    if (inhalt) html += zeile(b.id, SYMBOLE[b.id] ?? '⚙️', t(b.block), t('app.menu.' + b.id), inhalt);
  }

  html += '<div class="mz-abstand"></div>' + zeile('info', 'ℹ️', t('info.block'), t('app.menu.info'), infoKarte());
  html += zeile('familie', '🧩', t('familie.block'), t('familie.unter'), familieKarte());

  if (speicher.testkonto()) {
    const an = speicher.debug();
    html += `<section class="karte debugkarte"><label class="schalter"><input type="checkbox" id="debugModus" ${an ? 'checked' : ''}> ${esc(t('app.debug.titel'))}</label>
      <p class="leise">${esc(t('app.debug.hinweis'))}</p></section>`;
    if (an) html += debugOptionen() + (ichWaehlen && ichUnten ? ichKarte() : '');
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
  'meld-test': () => meldungenTest(),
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
  else if (el.id?.startsWith('meld')) await meldungenAenderung(el);
  else if (el.id === 'debugModus') await debugSchalten(el.checked);
  else if (el.id === 'testmodus') await speicher.setzeEinstellungen({ testmodus: el.checked });
  else if (el.id === 'sprachWahl') setzeSprache(el.value);
  else if (el.id === 'dateiSicherung' && el.files[0] && modus !== 'cloud') { await sicherungEinlesen(el.files[0]); el.value = ''; }
  else await haushaltAenderung(el);
}
