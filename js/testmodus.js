// Ein Testmodus für alle Bereiche zusammen (nur im Debug Mode). Bedient wird er über die Kachel unter der Überschrift:
//   Ein    zeigt Kopien der Daten, die nur auf diesem Gerät liegen (beim ersten Mal frisch von den echten Daten gezogen)
//   Aus    zeigt wieder die echten Daten; die Kopien bleiben liegen
//   Reset  verwirft die Kopien und zieht sie neu von den echten Daten
// Was die einzelnen Bereiche dafür mitbringen, steht in bausteine.js. Gilt „Test“, dann in ALLEN Bereichen – nie nur in manchen.
import { t } from './i18n.js';
import { speicher } from './speicher.js';
import { BAUSTEINE } from './bausteine.js';
import { esc, zeichne, bestaetige, meldung } from './gemeinsam.js';

const AN = 'cave.test.an'; // der Testmodus lief zuletzt: nach dem Neuladen dort weitermachen
let an = false;
export const testAn = () => an;

const mitTest = () => BAUSTEINE.filter(b => b.testEin);

function einschalten() {
  if (!speicher.debug() || !mitTest().every(b => b.testGespeichert() || b.testBereit())) return false;
  for (const b of mitTest()) b.testEin();
  an = true;
  localStorage.setItem(AN, '1');
  return true;
}

export function testAus() {
  for (const b of mitTest()) b.testAus();
  an = false;
  localStorage.removeItem(AN);
}

// Alles verwerfen (Reset und „Debug Mode aus“)
export function testVerwerfen() {
  testAus();
  for (const b of mitTest()) b.testEnde();
}

export const testGemerkt = () => mitTest().some(b => b.testGemerkt());

// Beim Start: nur weitermachen, wenn für jeden Bereich die Kopie noch da ist
export function testWiederherstellen() {
  if (localStorage.getItem(AN) !== '1') return;
  if (!speicher.debug() || !mitTest().every(b => b.testGespeichert())) { localStorage.removeItem(AN); return; }
  einschalten();
}

// Darf dieses Konto den Debug Mode nicht mehr benutzen, zurück zu den echten Daten
export function testPruefen() {
  if (an && !speicher.debug()) testAus();
}

// Kachel unter der Überschrift. zusatz: Knöpfe des gerade offenen Bereichs (z. B. die Test-Uhr des Müllkalenders)
export function testKachel(zusatz) {
  if (!speicher.debug()) return '';
  const k = (aktion, text) => `<button type="button" class="sek klein" data-aktion="${aktion}">${esc(t(text))}</button>`;
  return `<div class="tk-zeile"><span class="tk-stand"><b>${esc(t(an ? 'app.test.an' : 'app.test.aus'))}</b> <small>${esc(t(an ? 'app.test.anHinweis' : 'app.test.ausHinweis'))}</small></span>
    <span class="tk-knoepfe">${an ? k('test-reset', 'app.test.reset') + k('test-ausschalten', 'app.test.ausschalten') : k('test-einschalten', 'app.test.einschalten')}</span></div>${an ? zusatz : ''}`;
}

const nochNichtBereit = () => meldung(t('app.test.an'), `<p>${esc(t('app.test.laedt'))}</p>`);

export const testAktionen = {
  'test-einschalten': () => { if (einschalten()) zeichne(); else nochNichtBereit(); },
  'test-ausschalten': () => { testAus(); zeichne(); },
  'test-reset': async () => {
    if (!mitTest().every(b => b.testBereit())) return nochNichtBereit();
    if (!await bestaetige(t('app.test.resetTitel'), `<p>${esc(t('app.test.resetText'))}</p>`, t('app.test.reset'))) return;
    testVerwerfen();
    einschalten();
    zeichne();
  },
};
