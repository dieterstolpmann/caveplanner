// Oberfläche der Haushalts-App. Alle Texte kommen über t() aus js/lang/app.js.
import {
  t, geld, geldMitVorzeichen, betragText, datumKurz, datumTag, monatUeberschrift, zeitraumName, namenListe,
  uebersetzeSeite, SPRACHEN, sprache, setzeSprache,
} from './i18n.js';
import {
  KONTO, parseBetrag, teile, salden, gruppeVon, gruppenStaende, gruppenAusgleich, offene, summen, zeitraum,
  monatVon, offeneMonate, abschliessbar, ersterTagNach,
} from './rechnen.js';
import { standText, mailLink, abschlussText } from './bericht.js';
import { parseCsv, flatasticZuEintraegen } from './import.js';
import { speicher, modus, setzeModus } from './speicher.js';
import { einkaufTabs, zeichneEinkaufen, einkaufInit, einkaufTest, einkaufEinstellungen, einkaufTestGemerkt, einkaufTestEnde } from './einkauf-ui.js';
import { testStarten, testFortsetzen, testGemerkt, testIch, setzeTestIch, testBeenden } from './finanz-test.js';
import { setzeDebug } from './debug.js';
import { ICONS, BEREICHE, STIFT } from './icons.js';

const ICH_KEY = 'haushalt.ich';
const $ = (sel, wurzel = document) => wurzel.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let S = speicher.daten();
let FT = null; // Finanz-Testmodus: die Kopie auf diesem Gerät (finanz-test.js), sonst null
const finanz = () => FT ?? speicher; // hierhin gehen alle Änderungen an den Finanzen
const ladeS = () => { S = FT ? { ...speicher.daten(), ...FT.daten() } : speicher.daten(); };
const FINANZ_TABS = ['uebersicht', 'abrechnung', 'archiv'];
// Wo man zuletzt war (Hauptpunkt unten, Reiter oben), merkt sich dieses Gerät: Nach Neuladen oder Neustart geht es dort weiter.
const ORT_KEY = 'cave.ort';
function gemerkterOrt() {
  try {
    const o = JSON.parse(localStorage.getItem(ORT_KEY));
    if (BEREICHE.includes(o?.b) && FINANZ_TABS.includes(o.t)) return o;
  } catch { /* nichts oder Unsinn gespeichert */ }
  return null;
}
const merkeOrt = () => { try { localStorage.setItem(ORT_KEY, JSON.stringify({ b: bereich, t: tab })); } catch { /* Speicher voll */ } };
const startOrt = gemerkterOrt();
let bereich = startOrt?.b ?? 'finanzen'; // Hauptpunkt der Leiste unten
let tab = startOrt?.t ?? 'uebersicht'; // zweites Menü oben (nur in Finanzen)
let ich = localStorage.getItem(ICH_KEY);
const festeWahl = () => { if (FT) return; const p = speicher.meinePerson(); if (p) ich = p; };
let suchtext = '';
let neuerAbschluss = null; // frisch gemachter Kassensturz: in „Abschlüsse“ aufgeklappt
// Menü: was aufgeklappt ist, soll ein Neuzeichnen (jede Änderung in der Datenbank) überstehen
const personOffen = new Set();
const aufgeklappt = new Set(); // „haushalt-neu“ und die Hilfe-Abschnitte

const heute = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const name = id => (id === KONTO ? t('app.konto') : S.personen.find(p => p.id === id)?.name ?? '?');
const personenIds = () => S.personen.map(p => p.id);
// Stand je gemeinsamem Konto (Gruppe), mit Namen wie „Anna und Ben“
const gruppenListe = stand => gruppenStaende(stand, S.personen).map(g => ({ ...g, name: namenListe(g.mitglieder.map(name)) }));
const meineGruppe = stand => gruppenListe(stand).find(g => g.mitglieder.includes(ich));
// Ändern und Löschen: nur eigene Einträge, solange noch kein Kassensturz gemacht wurde
const darfAendern = e => !e.abschluss && !!ich && e.angelegtVon === ich;

// ---------- Dialoge ----------

function bestaetige(titel, textHtml, okText, gefahr = false) {
  return new Promise(fertig => {
    const d = $('#bestaetigung');
    d.innerHTML = `<form method="dialog"><h2>${esc(titel)}</h2><div class="dlgtext">${textHtml}</div>
      <div class="knoepfe"><button class="sek" value="nein">${esc(t('app.abbrechen'))}</button>
      <button class="${gefahr ? 'gefahr' : 'prim'}" value="ja">${esc(okText ?? t('app.ok'))}</button></div></form>`;
    d.returnValue = '';
    d.onclose = () => fertig(d.returnValue === 'ja');
    d.showModal();
  });
}

function meldung(titel, textHtml) {
  const d = $('#bestaetigung');
  d.innerHTML = `<form method="dialog"><h2>${esc(titel)}</h2><div class="dlgtext">${textHtml}</div>
    <div class="knoepfe"><button class="prim" value="ok">${esc(t('app.ok'))}</button></div></form>`;
  d.onclose = null;
  d.showModal();
}

// ---------- Zeichnen ----------

function zeichne() {
  for (const b of document.querySelectorAll('#leiste [data-bereich]')) {
    b.setAttribute('aria-current', String(b.dataset.bereich === bereich));
  }
  const finanzen = bereich === 'finanzen';
  $('#titel').textContent = t('app.bereich.' + bereich);

  // Oben rechts: Stand des eigenen gemeinsamen Kontos (nur im Bereich Finanzen sichtbar)
  const kopfStand = $('#kopfStand');
  const ids = personenIds();
  if (ich && ids.includes(ich)) {
    const stand = meineGruppe(salden(offene(S.eintraege), ids))?.betrag ?? 0;
    kopfStand.textContent = geldMitVorzeichen(stand);
    kopfStand.className = 'stand ' + (stand > 0 ? 'plus' : stand < 0 ? 'minus' : 'null');
  }
  kopfStand.hidden = !(finanzen && ich && ids.includes(ich));

  // Zweites Menü oben (nur Finanzen)
  const tabs = $('#tabs');
  const einkaufen = bereich === 'einkaufen';
  const finanzTest = finanzen && !!FT;
  tabs.hidden = !(finanzen || einkaufen); // Finanzen: Übersicht/Abrechnung/Archiv, Einkaufen: eine Liste je Reiter
  if (finanzen) {
    tabs.innerHTML = FINANZ_TABS.map(x =>
      `<button type="button" role="tab" data-tab="${x}" aria-selected="${x === tab}">${esc(t('app.tab.' + x))}</button>`).join('');
  } else if (einkaufen) {
    tabs.innerHTML = einkaufTabs();
  }
  $('#neuKnopf').hidden = !(finanzen && tab === 'uebersicht');

  if (finanzen) {
    $('#inhalt').innerHTML = finanzStreifen() + { uebersicht: zeichneFinanzUebersicht, abrechnung: zeichneUebersicht, archiv: zeichneAbschluesse }[tab]();
    if (tab === 'uebersicht') filtereListe();
  } else if (einkaufen) {
    $('#inhalt').innerHTML = zeichneEinkaufen();
  } else if (bereich === 'menue') {
    $('#inhalt').innerHTML = zeichneEinstellungen();
  } else {
    $('#inhalt').innerHTML = zeichnePlatzhalter(bereich);
  }

  // Kennzeichen neben dem Titel: auf der Einkaufsseite „Produktiv“ bzw. „Testmodus“, sonst wie bisher
  const marke = $('.titelblock .mockup');
  if (marke) {
    const art = einkaufen ? (einkaufTest() ? 'test' : 'produktiv') : finanzTest ? 'test' : '';
    marke.textContent = t(art === 'test' ? 'app.testmarke' : art === 'produktiv' ? 'app.produktiv' : 'app.mockup');
    marke.classList.toggle('test', art === 'test');
    marke.classList.toggle('produktiv', art === 'produktiv');
  }
  document.body.classList.toggle('ek-test', (einkaufen && einkaufTest()) || finanzTest);
}

// Seiten, die es noch nicht gibt (Einkaufen, Müllkalender, Pinnwand)
function zeichnePlatzhalter(b) {
  return `<section class="karte platzhalter"><div class="gross">${ICONS[b]}</div>
    <h2>${esc(t('app.bereich.' + b))}</h2><p class="leise">${esc(t('app.platzhalter'))}</p></section>`;
}

// Finanzen → Übersicht: kurzer Stand und die offenen Einträge
function zeichneFinanzUebersicht() {
  const stand = salden(offene(S.eintraege), personenIds());
  let html = `<section class="karte kurz"><ul class="zeilen">${gruppenListe(stand).map(g =>
    `<li><span>${esc(g.name)}</span><strong class="${standKlasse(g.betrag)}">${esc(standText(g.betrag))}</strong></li>`).join('')}</ul></section>`;
  return html + zeichneEintraege();
}

// Leiste ganz unten: ein Symbol mit kleinem Untertitel je Hauptpunkt
function baueLeiste() {
  $('#leiste').innerHTML = BEREICHE.map(b =>
    `<button type="button" data-bereich="${b}">${ICONS[b]}<span>${esc(t('app.nav.' + b))}</span></button>`).join('');
}

const standKlasse = v => (v > 0 ? 'plus' : v < 0 ? 'minus' : 'null');

function zeichneUebersicht() {
  const off = offene(S.eintraege);
  const ids = personenIds();
  const stand = salden(off, ids);
  const gruppen = gruppenListe(stand);
  const vorschlag = gruppenAusgleich(stand, S.personen);
  const sum = summen(off);
  const zr = zeitraum(off);
  const gruppenName = id => gruppen.find(g => g.id === id)?.name ?? '?';

  let html = `<section class="karte"><h2>${esc(t('app.ue.stand'))}</h2>`;
  if (!sum.anzahl) {
    html += `<p class="leise">${esc(t('app.ue.leer'))}</p>`;
  } else {
    html += `<p class="leise">${esc(t('app.ue.zeitraum', { von: datumKurz(zr.von), bis: datumKurz(zr.bis) }))}<br>
      ${esc(t('app.ue.summen', { anzahl: sum.anzahl, ausgaben: geld(sum.ausgaben), einnahmen: geld(sum.einnahmen) }))}</p>`;
  }
  html += '<ul class="zeilen">';
  for (const g of gruppen) html += `<li><span>${esc(g.name)}</span><strong class="${standKlasse(g.betrag)}">${esc(standText(g.betrag))}</strong></li>`;
  html += '</ul>';
  if (gruppen.some(g => g.mitglieder.length > 1)) {
    html += `<details class="einzel"><summary>${esc(t('app.ue.einzel'))}</summary><ul class="zeilen">${S.personen.map(p => {
      const v = stand[p.id] ?? 0;
      return `<li><span>${esc(p.name)}</span><strong class="${standKlasse(v)}">${esc(standText(v))}</strong></li>`;
    }).join('')}</ul></details>`;
  }
  html += '</section>';

  html += `<section class="karte"><h2>${esc(t('app.ue.ausgleich'))}</h2>`;
  if (!vorschlag.length) html += `<p class="leise">${esc(t('app.ue.nichts'))}</p>`;
  for (const v of vorschlag) {
    html += `<div class="vorschlag"><span>${esc(t('app.ue.ueberweist', { von: gruppenName(v.von), an: gruppenName(v.an) }))}</span>
      <strong>${esc(geld(v.betrag))}</strong></div>`;
  }
  html += '</section>';

  // Monate abschließen: ein Knopf je Monat mit offenen Einträgen, erst nach Monatsende bedienbar
  const monate = offeneMonate(S.eintraege);
  html += `<section class="karte"><h2>${esc(t('app.ue.monate'))}</h2><p class="leise">${esc(t('app.ue.monateHinweis'))}</p>`;
  if (!monate.length) html += `<p class="leise">${esc(t('app.ue.monateKeine'))}</p>`;
  for (const m of monate) {
    const frei = abschliessbar(m.monat, heute());
    const zeile2 = [t('app.ue.anzahl', { anzahl: m.anzahl }), frei ? '' : t('app.ue.erstAb', { datum: datumKurz(ersterTagNach(m.monat)) })].filter(Boolean).join(' · ');
    html += `<div class="vorschlag"><span><b>${esc(monatUeberschrift(m.monat + '-01'))}</b><br><span class="leise">${esc(zeile2)}</span></span>
      <button class="prim klein" data-aktion="monat-abschliessen" data-monat="${esc(m.monat)}" ${frei ? '' : 'disabled'}>${esc(t('app.ue.abschliessen'))}</button></div>`;
  }
  html += '</section>';
  return html;
}

// Eine Zeile in der Eintragsliste (auch im Abschluss-Archiv, dort ohne Antippen)
function eintragZeile(e, antippbar) {
  let titel;
  let unten;
  let betrag;
  let klasse = '';
  if (e.typ === 'ausgleich') {
    titel = t('app.ei.ausgleichTitel', { von: name(e.von), an: name(e.an) });
    unten = datumTag(e.datum);
    betrag = geld(e.betrag);
    klasse = 'ausgleich';
  } else {
    titel = e.titel;
    const alle = personenIds().every(id => e.beteiligte.includes(id));
    const wer = e.typ === 'einnahme' ? t('app.ei.erhalten', { wer: name(e.zahler) }) : t('app.ei.gezahlt', { wer: name(e.zahler) });
    unten = [datumTag(e.datum), wer, e.zahler === KONTO ? '' : alle ? '' : t('app.ei.fuer', { namen: e.beteiligte.map(name).join(', ') }), e.kategorie]
      .filter(Boolean).join(' · ');
    betrag = (e.typ === 'einnahme' ? '+' : '') + geld(e.betrag);
    if (e.typ === 'einnahme') klasse = 'einnahme';
  }
  // Eigener Anteil wie in Flatastic: was diese Eintragszeile für „mich“ bedeutet
  let anteil = '';
  if (ich && e.typ !== 'ausgleich' && e.zahler !== KONTO) {
    const meins = meineGruppe(salden([e], personenIds()))?.betrag ?? 0;
    if (meins !== 0) anteil = `<small class="${standKlasse(meins)}">${esc(geldMitVorzeichen(meins))}</small>`;
  }
  const attr = antippbar ? `data-aktion="eintrag" data-id="${esc(e.id)}" tabindex="0" role="button"` : '';
  return `<li class="eintrag ${klasse}" ${attr}><div><b>${esc(titel)}</b><span class="leise">${esc(unten)}</span></div>
    <div class="rechts"><b>${esc(betrag)}</b>${anteil}</div></li>`;
}

const sortiert = liste => [...liste].sort((a, b) => b.datum.localeCompare(a.datum) || (b.nr ?? 0) - (a.nr ?? 0));

function zeichneEintraege() {
  return `<input id="suche" type="search" class="suche" placeholder="${esc(t('app.ei.suche'))}" value="${esc(suchtext)}" autocomplete="off">
    <div id="liste"></div>`;
}

function filtereListe() {
  const q = suchtext.trim().toLowerCase();
  const liste = sortiert(offene(S.eintraege).filter(e => !e.geloescht)).filter(e => {
    if (!q) return true;
    const text = [e.titel, e.kategorie, e.zahler && name(e.zahler), e.von && name(e.von), e.an && name(e.an)].join(' ').toLowerCase();
    return text.includes(q);
  });
  let html = '';
  let monat = '';
  for (const e of liste) {
    const m = monatUeberschrift(e.datum);
    if (m !== monat) {
      if (monat) html += '</ul>';
      html += `<h3 class="monat">${esc(m)}</h3><ul class="eintraege">`;
      monat = m;
    }
    html += eintragZeile(e, true);
  }
  if (monat) html += '</ul>';
  const nochNichts = !offene(S.eintraege).some(e => !e.geloescht);
  $('#liste').innerHTML = html || `<p class="leise mitte">${esc(nochNichts ? t('app.ue.leer') : t('app.ei.leer'))}</p>`;
}

function zeichneAbschluesse() {
  const liste = [...S.abschluesse].sort((a, b) => (b.monat ?? b.datum).localeCompare(a.monat ?? a.datum));
  if (!liste.length) return `<p class="leise mitte">${esc(t('app.ab.leer'))}</p>`;
  const zeilen = arr => `<ul class="zeilen">${arr.join('')}</ul>`;
  let html = '';
  for (const a of liste) {
    const eintr = sortiert(S.eintraege.filter(e => e.abschluss === a.id && !e.geloescht));
    html += `<details class="karte" ${a.id === neuerAbschluss ? 'open' : ''}><summary><b>${esc(a.bezeichnung)}</b>
      <span class="leise">${esc(t('app.ab.kopf', { datum: datumKurz(a.datum), anzahl: eintr.length }))}</span></summary>
      <h3>${esc(t('app.ab.staende'))}</h3>${zeilen(a.gruppen.map(g =>
        `<li><span>${esc(g.name)}</span><strong class="${standKlasse(g.betrag)}">${esc(standText(g.betrag))}</strong></li>`))}`;
    if (a.gruppen.some(g => g.mitglieder > 1)) {
      html += `<h3>${esc(t('app.ab.einzel'))}</h3>${zeilen(a.einzel.map(p =>
        `<li><span>${esc(p.name)}</span><strong class="${standKlasse(p.betrag)}">${esc(standText(p.betrag))}</strong></li>`))}`;
    }
    html += `<h3>${esc(t('app.ab.ueberweisungen'))}</h3>`;
    html += a.ueberweisungen.length
      ? zeilen(a.ueberweisungen.map(v => `<li><span>${esc(t('app.ue.ueberweist', { von: v.vonName, an: v.anName }))}</span><strong>${esc(geld(v.betrag))}</strong></li>`))
      : `<p class="leise">${esc(t('app.ue.nichts'))}</p>`;
    html += `<div class="knoepfe links"><a class="knopf prim" href="${esc(mailLink(a, personenMitMail()))}">${esc(t('app.ab.mail'))}</a>
      ${navigator.share ? `<button class="sek" data-aktion="abschluss-teilen" data-id="${esc(a.id)}">${esc(t('app.ab.teilen'))}</button>` : ''}</div>`;
    html += `<h3>${esc(t('app.ab.eintraege'))}</h3><ul class="eintraege">${eintr.map(e => eintragZeile(e, true)).join('')}</ul>`;
    html += `<button class="sek breit" data-aktion="abschluss-oeffnen" data-id="${esc(a.id)}">${esc(t('app.ab.wiederOeffnen'))}</button></details>`;
  }
  return html;
}

// In der Produktivversion bestimmt das Google-Konto, wer man ist; im Testmodus (und lokal) wählt man selbst.
function festePerson() {
  if (FT) return null;
  const p = speicher.meinePerson();
  return p && personenIds().includes(p) ? p : null;
}

function kontoKarte() {
  const nutzer = speicher.benutzer();
  if (modus === 'cloud') {
    return `<section class="karte"><h2>${esc(t('app.konto.titel'))}</h2>
      <p>${esc(t('app.konto.angemeldet', { email: nutzer?.email ?? '?' }))}</p>
      ${speicher.debug() ? `<label class="schalter testfkt"><input type="checkbox" id="testmodus" ${S.testmodus ? 'checked' : ''}> ${esc(t('app.konto.testmodus'))}</label>
      <p class="leise testfkt">${esc(t(S.testmodus ? 'app.konto.testmodusAn' : 'app.konto.testmodusAus'))}</p>`
    : `<p class="leise">${esc(t(speicher.meinePerson() ? 'app.konto.testmodusAus' : 'app.konto.nichtZugeordnet'))}</p>`}
      <div class="reihe"><button class="sek" data-aktion="abmelden">${esc(t('app.konto.abmelden'))}</button>
      <button class="sek" data-aktion="zu-lokal">${esc(t('app.konto.zuLokal'))}</button></div></section>`;
  }
  return `<section class="karte"><h2>${esc(t('app.konto.titel'))}</h2><p class="leise">${esc(t('app.konto.lokal'))}</p>
    <button class="sek breit" data-aktion="zu-cloud">${esc(t('app.konto.zuCloud'))}</button></section>`;
}

// Zeitstempel (UTC, ISO) → Kalendertag der Ortszeit als „JJJJ-MM-TT“
const lokalerTag = zeit => {
  const d = new Date(zeit);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---------- Haushalt: Personen und wer hinein darf, zusammen ----------

const meineMail = () => (speicher.benutzer()?.email ?? '').toLowerCase();

// Welche Zugänge (Google-Adressen) gehören zu welcher Person? Feste Zuordnung, sonst die Angabe der Einladung, sonst gleiche E-Mail.
function zugaenge() {
  const je = {}, ohne = [];
  const ids = personenIds();
  for (const [mail, m] of Object.entries(S.mitglieder ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    const p = [S.konten?.[mail], m.person, S.personen.find(q => (q.email ?? '').toLowerCase() === mail)?.id].find(x => x && ids.includes(x));
    if (p) (je[p] ??= []).push(mail); else ohne.push(mail);
  }
  return { je, ohne };
}
const personenMitMail = () => {
  const { je } = zugaenge();
  return S.personen.map(p => ({ ...p, email: (p.email ?? '').trim() || je[p.id]?.[0] || '' }));
};

const zugangStatus = mail => {
  const m = S.mitglieder[mail];
  return m.dabei ? t('app.mit.dabei', { datum: datumKurz(lokalerTag(m.dabei)) }) : t('app.mit.offen');
};
const zugangKnoepfe = (mail, mitAdresse) => `<div class="hh-knoepfe">${mitAdresse ? `<span class="leise">${esc(mail)}</span>` : ''}
  <button class="sek klein" data-aktion="einladung-teilen" data-mail="${esc(mail)}">${esc(t('app.mit.teilen'))}</button>
  <button class="gefahr klein" data-aktion="mitglied-entfernen" data-mail="${esc(mail)}">${esc(t('app.mit.entfernen'))}</button></div>`;

function personKarte(p, meine, zugang) {
  const cloud = modus === 'cloud';
  const ichSelbst = p.id === meine;
  const partner = S.personen.filter(q => q.id !== p.id && gruppeVon(q) === gruppeVon(p));
  const zeilen = !cloud ? (p.email ? [`<span class="leise">${esc(p.email)}</span>`] : [])
    : zugang.length ? zugang.map(mail => `<span class="leise">${esc(mail)}</span><span class="leise${S.mitglieder[mail].dabei ? '' : ' offen'}">${esc(zugangStatus(mail))}</span>`)
      : [`<span class="leise">${esc(t('app.hh.keinZugang'))}</span>`];
  const offen = personOffen.has(p.id);
  return `<div class="hh-person${ichSelbst ? ' hh-ich' : ''}" data-karte="${esc(p.id)}">
    <div class="hh-kopf"><b>${esc(p.name)}</b>${ichSelbst ? `<span class="leise">${esc(t('app.mit.du'))}</span>` : ''}
      <button type="button" class="hh-stift" data-aktion="person-auf" data-person="${esc(p.id)}" aria-expanded="${offen}" aria-label="${esc(t('app.hh.bearbeiten', { name: p.name }))}">${STIFT}</button></div>
    ${zeilen.join('')}
    <span class="leise">${esc(partner.length ? t('app.hh.zusammen', { namen: partner.map(q => q.name).join(', ') }) : t('app.hh.allein'))}</span>
    <div class="hh-bearb"${offen ? '' : ' hidden'}>
      <label>${esc(t('app.es.personName'))}</label><input class="personName" data-person="${esc(p.id)}" value="${esc(p.name)}" aria-label="${esc(t('app.es.personName'))}">
      <label>${esc(t('app.es.gruppe'))}</label><select class="personGruppe" data-person="${esc(p.id)}"><option value="">${esc(t('app.es.gruppeKeine'))}</option>${
        S.personen.filter(q => q.id !== p.id).map(q => `<option value="${esc(q.id)}" ${partner[0]?.id === q.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select>
      <label>${esc(t(cloud ? 'app.hh.abschlussMail' : 'app.es.email'))}</label><input class="personEmail" type="email" inputmode="email" data-person="${esc(p.id)}" value="${esc(p.email ?? '')}" placeholder="${esc(zugang[0] ?? '')}">
      ${!cloud ? '' : zugang.length ? zugang.map(mail => zugangKnoepfe(mail, zugang.length > 1)).join('')
        : `<label>${esc(t('app.hh.einladenMail'))}</label><div class="reihe"><input class="hh-mail" type="email" inputmode="email" autocomplete="off" data-person="${esc(p.id)}" placeholder="${esc(t('app.mit.mailBeispiel'))}">
          <button class="sek" data-aktion="einladen-person" data-person="${esc(p.id)}">${esc(t('app.mit.einladen'))}</button></div><p class="fehler hh-fehler" role="alert"></p>`}
    </div></div>`;
}

function haushaltKarte() {
  const cloud = modus === 'cloud';
  const { je, ohne } = cloud ? zugaenge() : { je: {}, ohne: [] };
  const meine = [cloud && S.konten?.[meineMail()], cloud && S.mitglieder?.[meineMail()]?.person, ich].find(x => x && personenIds().includes(x)) ?? null;
  const reihe = [...S.personen].sort((a, b) => (b.id === meine) - (a.id === meine));
  let h = `<section class="karte haushalt"><h2>${esc(t('app.hh.titel', { anzahl: S.personen.length }))}</h2>`;
  h += reihe.map(p => personKarte(p, meine, je[p.id] ?? [])).join('');
  h += ohne.map(mail => `<div class="hh-person hh-ohne${mail === meineMail() ? ' hh-ich' : ''}"><div class="hh-kopf"><b>${esc(mail)}</b>${mail === meineMail() ? `<span class="leise">${esc(t('app.mit.du'))}</span>` : ''}</div>
      <span class="leise">${esc(t('app.hh.ohnePerson'))}</span><span class="leise${S.mitglieder[mail].dabei ? '' : ' offen'}">${esc(zugangStatus(mail))}</span>${zugangKnoepfe(mail, false)}</div>`).join('');
  h += `<details class="hh-neu" data-auf="haushalt-neu"${aufgeklappt.has('haushalt-neu') ? ' open' : ''}><summary>＋ ${esc(t(cloud ? 'app.hh.neu' : 'app.es.neuePerson'))}</summary>
    <label>${esc(t('app.es.neuePerson'))}</label><div class="reihe"><input id="neuePerson" placeholder="${esc(t('app.es.personName'))}" aria-label="${esc(t('app.es.neuePerson'))}">
    <button class="sek" data-aktion="person-neu">${esc(t('app.es.hinzufuegen'))}</button></div>`;
  if (cloud) {
    h += `<p class="leise">${esc(t('app.mit.hinweis'))}</p>
      <label for="einlMail">${esc(t('app.mit.mail'))}</label><input id="einlMail" type="email" inputmode="email" autocomplete="off" placeholder="${esc(t('app.mit.mailBeispiel'))}">
      <label for="einlPerson">${esc(t('app.mit.person'))}</label><select id="einlPerson"><option value="">${esc(t('app.mit.personKeine'))}</option>${S.personen.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
      <p id="einlFehler" class="fehler" role="alert"></p>
      <button class="prim breit" data-aktion="einladen">${esc(t('app.mit.einladen'))}</button>`;
  }
  return h + '</details></section>';
}

// Einladen: aus „neue Person einladen“ oder direkt bei einer Person, die noch keinen Zugang hat
async function einladen(mailRoh, person, fehler) {
  const mail = mailRoh.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { fehler.textContent = t('app.mit.fehlerMail'); return; }
  if (S.mitglieder?.[mail]) { fehler.textContent = t('app.mit.fehlerSchon'); return; }
  const eintrag = { von: meineMail(), am: new Date().toISOString(), ...(person ? { person } : {}) };
  await speicher.setzeMitglieder({ ...(S.mitglieder ?? {}), [mail]: eintrag });
  if (await bestaetige(t('app.mit.eingeladenTitel'), `<p>${esc(t('app.mit.eingeladenText', { mail }))}</p>`, t('app.mit.teilen'))) teileEinladung(mail);
}

// Einladungstext zum Weiterschicken (WhatsApp, Mail …): die App verschickt selbst nichts.
async function teileEinladung(mail) {
  const url = location.origin + location.pathname;
  const text = t('app.mit.text', { url, mail });
  if (navigator.share) { try { await navigator.share({ title: t('app.name'), text }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); meldung(t('app.mit.kopiertTitel'), `<p>${esc(t('app.mit.kopiertText'))}</p><p class="leise">${esc(text)}</p>`); }
  catch { meldung(t('app.mit.kopiertTitel'), `<p class="leise">${esc(text)}</p>`); }
}

// ---------- Debug Mode und Testmodus der Finanzen ----------

const kontoKennung = () => speicher.benutzer()?.email?.toLowerCase() ?? 'lokal';
const testGeaendert = () => { ladeS(); if (bereich !== 'einkaufen') zeichne(); };

const finanzStreifen = () => FT ? `<div class="ek-teststreifen" role="status"><span>${esc(t('app.ftest.streifen'))}</span><button type="button" class="sek klein" data-aktion="ftest-ende">${esc(t('app.ftest.endeKurz'))}</button></div>` : '';

function finanzTestKarte() {
  if (!speicher.debug()) return '';
  const knopf = (aktion, text) => `<button type="button" class="sek testknopf" data-aktion="${aktion}">${esc(t(text))}</button>`;
  return `<section class="karte"><div class="ek-menue">${FT ? knopf('ftest-neu', 'app.ftest.neu') + knopf('ftest-ende', 'app.ftest.ende') : knopf('ftest-an', 'app.ftest.an')}</div></section>`;
}

function finanzTestEin() {
  if (!speicher.debug()) return;
  FT = testStarten(speicher.daten(), kontoKennung(), testGeaendert);
  ladeS(); zeichne();
}
// Verwirft die Testkopie und stellt die echte Person wieder her
function finanzTestVerwerfen() {
  testBeenden(); FT = null;
  ich = localStorage.getItem(ICH_KEY);
  ladeS(); festeWahl();
}

async function debugSchalten(an) {
  if (!an && (testGemerkt() || einkaufTestGemerkt())
    && !(await bestaetige(t('app.debug.ausTitel'), `<p>${esc(t('app.debug.ausText'))}</p>`, t('app.debug.ausJa')))) { zeichne(); return; }
  setzeDebug(an);
  if (!an) { einkaufTestEnde(); finanzTestVerwerfen(); }
  else { ladeS(); festeWahl(); }
  zeichne();
}

// ---------- Menü ----------

const blockTitel = schluessel => `<h2 class="menueblock">${esc(t(schluessel))}</h2>`;

// Hilfe: ein Abschnitt je Teilbereich (Texte in js/lang/hilfe.js, dort mit einfachem HTML)
const HILFE = ['allgemein', 'finanzen', 'einkaufen'];
const hilfeKarte = () => `<section class="karte hilfe"><h2>${esc(t('hilfe.titel'))}</h2>${HILFE.map(x =>
  `<details data-auf="hilfe-${x}"${aufgeklappt.has('hilfe-' + x) ? ' open' : ''}><summary>${esc(t('hilfe.kopf.' + x))}</summary><div class="hilfetext">${t('hilfe.text.' + x)}</div></details>`).join('')}</section>`;

function zeichneEinstellungen() {
  const papierkorb = S.eintraege.filter(e => e.geloescht && !e.abschluss && e.angelegtVon === ich);
  let html = `<section class="karte menuekopf"><img src="icon-192.png" alt="" width="64" height="64"><div><b>${esc(t('app.name'))} <span class="mockup">${esc(t('app.mockup'))}</span></b><span class="leise">${esc(t('app.slogan'))}</span></div></section>`;
  html += `<p class="hinweis">${esc(t(modus === 'cloud' ? 'app.mockupHinweisCloud' : 'app.mockupHinweis'))}</p>`;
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
  if (SPRACHEN.length > 1) {
    html += `<section class="karte"><h2>${esc(t('app.es.sprache'))}</h2><select id="sprachWahl">${SPRACHEN.map(s => `<option value="${s.code}" ${s.code === sprache() ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></section>`;
  }
  html += `<section class="karte"><h2>${esc(t('app.es.daten'))}</h2><p class="leise">${esc(t('app.es.datenHinweis'))}</p>
    <button class="sek breit" data-aktion="sicherung-export">${esc(t('app.es.sicherungExport'))}</button>
    <button class="sek breit" data-aktion="sicherung-import" ${FT ? 'disabled' : ''}>${esc(t('app.es.sicherungImport'))}</button>
    <button class="gefahr breit" data-aktion="alles-loeschen" ${FT ? 'disabled' : ''}>${esc(t('app.es.allesLoeschen'))}</button>
    <input type="file" id="dateiSicherung" accept=".json,application/json" hidden>${FT ? `<p class="leise testfkt">${esc(t('app.ftest.gesperrt'))}</p>` : ''}</section>`;

  html += blockTitel('app.es.blockFinanzen');
  html += finanzStreifen() + finanzTestKarte();
  html += `<section class="karte"><label class="schalter"><input type="checkbox" id="kontoAktiv" ${S.kontoAktiv ? 'checked' : ''}> ${esc(t('app.es.konto'))}</label></section>`;
  html += `<section class="karte"><h2>${esc(t('app.es.kategorien'))}</h2>
    <p class="leise">${esc(t('app.es.kategorienHinweis'))}</p>
    <textarea id="kategorien" rows="6">${esc(S.kategorien.join('\n'))}</textarea></section>`;
  html += `<section class="karte"><button class="sek breit" data-aktion="csv-import">${esc(t('app.es.csvImport'))}</button>
    <input type="file" id="dateiCsv" accept=".csv,text/csv" hidden></section>`;
  html += `<section class="karte"><h2>${esc(t('app.es.papierkorb', { anzahl: papierkorb.length }))}</h2>`;
  if (!papierkorb.length) html += `<p class="leise">${esc(t('app.es.papierkorbLeer'))}</p>`;
  else {
    html += '<ul class="eintraege">';
    for (const e of sortiert(papierkorb)) {
      html += `<li class="eintrag">${eintragZeile(e, false).replace(/^<li[^>]*>|<\/li>$/g, '')}
        <div class="papierknoepfe"><button class="sek klein" data-aktion="wiederherstellen" data-id="${esc(e.id)}">${esc(t('app.es.wiederherstellen'))}</button>
        <button class="gefahr klein" data-aktion="endgueltig" data-id="${esc(e.id)}">${esc(t('app.es.endgueltig'))}</button></div></li>`;
    }
    html += '</ul>';
  }
  html += '</section>';

  html += blockTitel('app.es.blockEinkaufen');
  html += einkaufEinstellungen();

  html += `<p class="leise mitte">${esc(t('app.es.version', { version: self.APP_VERSION ?? '?' }))} · ${esc(t(modus === 'cloud' ? 'app.es.prototypCloud' : 'app.es.prototyp'))}</p>`;
  if (speicher.testkonto()) {
    html += `<section class="karte"><label class="schalter"><input type="checkbox" id="debugModus" ${speicher.debug() ? 'checked' : ''}> ${esc(t('app.debug.titel'))}</label>
      <p class="leise">${esc(t('app.debug.hinweis'))}</p></section>`;
  }
  return html;
}

// ---------- Eintrag nur ansehen (fremd oder abgeschlossen) ----------

function zeigeEintrag(e) {
  const zeile = (titel, wert) => `<li><span>${esc(titel)}</span><strong>${esc(wert)}</strong></li>`;
  const ausgleich = e.typ === 'ausgleich';
  const alle = !ausgleich && personenIds().every(id => (e.beteiligte ?? []).includes(id));
  let z = zeile(t('app.view.art'), t('app.typ.' + e.typ));
  z += zeile(ausgleich ? t('app.form.von') : t('app.form.titel'), ausgleich ? name(e.von) : e.titel);
  if (ausgleich) z += zeile(t('app.form.an'), name(e.an));
  z += zeile(t('app.form.betrag'), geld(e.betrag));
  z += zeile(t('app.form.datum'), datumKurz(e.datum));
  if (!ausgleich) {
    z += zeile(e.typ === 'einnahme' ? t('app.form.eingegangenAuf') : t('app.form.bezahltVon'), name(e.zahler));
    if (e.zahler !== KONTO) z += zeile(t('app.form.beteiligte'), alle ? t('app.view.alle') : e.beteiligte.map(name).join(', '));
    if (e.kategorie) z += zeile(t('app.form.kategorie'), e.kategorie);
  }
  if (e.angelegtVon) z += zeile(t('app.view.angelegt'), name(e.angelegtVon));
  if (e.geaendertVon) z += zeile(t('app.view.geaendert'), name(e.geaendertVon));
  const hinweis = e.abschluss ? t('app.view.gesperrt') : t('app.view.fremd', { wer: e.angelegtVon ? name(e.angelegtVon) : '?' });
  dlg.onclick = ev => { if (ev.target.closest('[data-f="schliessen"]')) dlg.close(); };
  dlg.oninput = null; dlg.onchange = null;
  dlg.innerHTML = `<h2>${esc(e.typ === 'ausgleich' ? t('app.typ.ausgleich') : e.titel)}</h2><ul class="zeilen">${z}</ul>
    <p class="leise">${esc(hinweis)}</p>
    <div class="knoepfe"><button type="button" class="prim" data-f="schliessen">${esc(t('app.schliessen'))}</button></div>`;
  dlg.showModal();
}

// ---------- Formular für einen Eintrag ----------

function oeffneFormular(id) {
  const alt = id ? S.eintraege.find(x => x.id === id) : null;
  if (alt && !darfAendern(alt)) return zeigeEintrag(alt);
  const ids = personenIds();
  const standardPerson = ids.includes(ich) ? ich : ids[0];
  const m = alt
    ? JSON.parse(JSON.stringify(alt))
    : { typ: 'ausgabe', datum: heute(), titel: '', zahler: standardPerson, beteiligte: [...ids], kategorie: '', von: standardPerson, an: ids.find(x => x !== standardPerson) ?? standardPerson };
  m.beteiligte ??= [...ids];
  m.zahler ??= standardPerson;
  m.von ??= standardPerson;
  m.an ??= ids.find(x => x !== m.von) ?? m.von;
  m.kategorie ??= '';
  m.titel ??= '';
  let text = alt ? betragText(alt.betrag) : '';

  const chips = (gruppe, auswahl, mitKonto) => {
    const alle = mitKonto && S.kontoAktiv ? [...S.personen, { id: KONTO, name: t('app.konto') }] : S.personen;
    return `<div class="chips" data-gruppe="${gruppe}">${alle.map(p =>
      `<button type="button" class="chip" data-wert="${esc(p.id)}" aria-pressed="${Array.isArray(auswahl) ? auswahl.includes(p.id) : auswahl === p.id}">${esc(p.name)}</button>`).join('')}</div>`;
  };

  function zeichneForm() {
    const ausgleich = m.typ === 'ausgleich';
    const konto = !ausgleich && m.zahler === KONTO;
    let html = `<h2>${esc(alt ? t('app.form.bearbeiten') : t('app.form.neu'))}</h2>
      <div class="segment" role="group">${(alt?.typ === 'ausgleich' ? ['ausgabe', 'einnahme', 'ausgleich'] : ['ausgabe', 'einnahme']).map(x =>
        `<button type="button" data-typ="${x}" aria-pressed="${m.typ === x}">${esc(t('app.typ.' + x))}</button>`).join('')}</div>`;
    if (ausgleich) {
      html += `<label>${esc(t('app.form.von'))}</label>${chips('von', m.von, false)}
        <label>${esc(t('app.form.an'))}</label>${chips('an', m.an, false)}`;
    } else {
      html += `<label for="fTitel">${esc(t('app.form.titel'))}</label>
        <input id="fTitel" value="${esc(m.titel)}" autocomplete="off">
        <label>${esc(m.typ === 'einnahme' ? t('app.form.eingegangenAuf') : t('app.form.bezahltVon'))}</label>${chips('zahler', m.zahler, true)}`;
      if (!konto) html += `<label>${esc(t('app.form.beteiligte'))}</label>${chips('beteiligte', m.beteiligte, false)}`;
    }
    html += `<label for="fBetrag">${esc(t('app.form.betrag'))}</label>
      <input id="fBetrag" inputmode="decimal" value="${esc(text)}" autocomplete="off" placeholder="0,00">
      <div id="vorschau" class="vorschau"></div>
      <label for="fDatum">${esc(t('app.form.datum'))}</label>
      <input id="fDatum" type="date" value="${esc(m.datum)}">`;
    if (!ausgleich && S.kategorien.length) {
      html += `<label for="fKategorie">${esc(t('app.form.kategorie'))}</label>
        <select id="fKategorie"><option value="">${esc(t('app.form.keine'))}</option>${S.kategorien.map(k =>
          `<option ${k === m.kategorie ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>`;
    }
    html += `<p id="fehler" class="fehler" role="alert"></p>
      <div class="knoepfe">${alt ? `<button type="button" class="gefahr" data-f="loeschen">${esc(t('app.loeschen'))}</button>` : ''}
      <button type="button" class="sek" data-f="abbrechen">${esc(t('app.abbrechen'))}</button>
      <button type="button" class="prim" data-f="speichern">${esc(t('app.speichern'))}</button></div>`;
    dlg.innerHTML = html;
    vorschau();
  }

  function vorschau() {
    const el = $('#vorschau', dlg);
    if (!el) return;
    const c = parseBetrag(text);
    let s = '';
    if (m.typ === 'ausgleich') {
      if (c && m.von !== m.an) s = t('app.vorschau.ausgleich', { von: name(m.von), an: name(m.an), betrag: geld(c) });
    } else if (m.zahler === KONTO) s = t('app.vorschau.konto');
    else if (c && m.beteiligte.length) {
      const werte = Object.values(teile(c, m.beteiligte, 0));
      s = werte.every(v => v === werte[0])
        ? t('app.vorschau.je', { betrag: geld(werte[0]) })
        : t('app.vorschau.jeCa', { betrag: geld(Math.round(c / m.beteiligte.length)) });
    }
    el.textContent = s;
  }

  function zeigeFehler(schluessel) { $('#fehler', dlg).textContent = t(schluessel); }

  async function speichern() {
    const c = parseBetrag(text);
    if (!c) return zeigeFehler('app.fehler.betrag');
    if (!m.datum) return zeigeFehler('app.fehler.datum');
    if (S.abschluesse.some(a => a.monat === monatVon(m.datum))) return zeigeFehler('app.fehler.monatZu');
    const ausgleich = m.typ === 'ausgleich';
    if (!ausgleich && !m.titel.trim()) return zeigeFehler('app.fehler.titel');
    if (!ausgleich && m.zahler !== KONTO && !m.beteiligte.length) return zeigeFehler('app.fehler.beteiligte');
    if (ausgleich && m.von === m.an) return zeigeFehler('app.fehler.vonAn');
    const jetzt = new Date().toISOString();
    const e = {
      id: alt?.id ?? neueId(),
      nr: alt?.nr ?? await finanz().neueNr(),
      typ: m.typ, datum: m.datum, betrag: c,
      angelegtVon: alt?.angelegtVon ?? ich ?? null, angelegtAm: alt?.angelegtAm ?? jetzt,
    };
    if (alt?.importiert) e.importiert = true;
    if (alt) { e.geaendertVon = ich ?? null; e.geaendertAm = jetzt; }
    if (ausgleich) { e.von = m.von; e.an = m.an; }
    else {
      e.titel = m.titel.trim();
      e.kategorie = m.kategorie;
      e.zahler = m.zahler;
      e.beteiligte = m.zahler === KONTO ? [] : m.beteiligte;
    }
    await finanz().setzeEintrag(e);
    dlg.close();
  }

  async function loeschen() {
    const ok = await bestaetige(t('app.form.loeschenTitel'), `<p>${esc(t('app.form.loeschenText'))}</p>`, t('app.loeschen'), true);
    if (!ok) return;
    await finanz().setzeEintrag({ ...alt, geloescht: true, geaendertVon: ich ?? null, geaendertAm: new Date().toISOString() });
    dlg.close();
  }

  dlg.oninput = ev => {
    if (ev.target.id === 'fTitel') m.titel = ev.target.value;
    else if (ev.target.id === 'fBetrag') { text = ev.target.value; vorschau(); }
    else if (ev.target.id === 'fDatum') m.datum = ev.target.value;
  };
  dlg.onchange = ev => { if (ev.target.id === 'fKategorie') m.kategorie = ev.target.value; };
  dlg.onclick = ev => {
    const typKnopf = ev.target.closest('[data-typ]');
    if (typKnopf) { m.typ = typKnopf.dataset.typ; zeichneForm(); return; }
    const f = ev.target.closest('[data-f]')?.dataset.f;
    if (f === 'abbrechen') dlg.close();
    else if (f === 'speichern') speichern();
    else if (f === 'loeschen') loeschen();
    const chip = ev.target.closest('.chip');
    if (!chip) return;
    const gruppe = chip.parentElement.dataset.gruppe;
    const wert = chip.dataset.wert;
    if (gruppe === 'beteiligte') {
      m.beteiligte = m.beteiligte.includes(wert) ? m.beteiligte.filter(x => x !== wert) : [...m.beteiligte, wert];
      chip.setAttribute('aria-pressed', String(m.beteiligte.includes(wert)));
      vorschau();
    } else {
      const warKonto = m.zahler === KONTO;
      m[gruppe] = wert;
      if (gruppe === 'zahler' && (wert === KONTO || warKonto)) { zeichneForm(); return; }
      for (const c of chip.parentElement.children) c.setAttribute('aria-pressed', String(c === chip));
      vorschau();
    }
  };
  zeichneForm();
  dlg.showModal();
  if (!alt) $('#fTitel', dlg)?.focus();
}

// ---------- Kassensturz ----------

async function monatAbschliessen(monat) {
  if (!abschliessbar(monat, heute())) return;
  // Nur dieser Monat: Einträge anderer Monate (z. B. schon angefangener Januar) bleiben offen.
  const imMonat = S.eintraege.filter(e => !e.abschluss && monatVon(e.datum) === monat);
  const aktiv = imMonat.filter(e => !e.geloescht);
  if (!aktiv.length) return;
  const stand = salden(aktiv, personenIds());
  const gruppen = gruppenListe(stand);
  const gname = id => gruppen.find(g => g.id === id)?.name ?? '?';
  const vorschlag = gruppenAusgleich(stand, S.personen).map(v => ({ ...v, vonName: gname(v.von), anName: gname(v.an) }));
  const zr = zeitraum(aktiv);
  const bez = monatUeberschrift(monat + '-01');
  const staende = `<ul class="zeilen">${gruppen.map(g => `<li><span>${esc(g.name)}</span><strong class="${standKlasse(g.betrag)}">${esc(standText(g.betrag))}</strong></li>`).join('')}</ul>`;
  const liste = vorschlag.length
    ? `<ul class="zeilen">${vorschlag.map(v => `<li><span>${esc(t('app.ue.ueberweist', { von: v.vonName, an: v.anName }))}</span><strong>${esc(geld(v.betrag))}</strong></li>`).join('')}</ul>`
    : `<p class="leise">${esc(t('app.ue.nichts'))}</p>`;
  const ok = await bestaetige(t('app.ks.titel', { monat: bez }),
    `<p>${esc(t('app.ks.text', { monat: bez }))}</p>${staende}<h3>${esc(t('app.ab.ueberweisungen'))}</h3>${liste}`, t('app.ks.abschliessen'));
  if (!ok) return;
  const id = neueId();
  await finanz().setzeAbschluss({
    id, monat, datum: heute(), bezeichnung: bez, von: zr.von, bis: zr.bis, anzahl: aktiv.length,
    gruppen: gruppen.map(g => ({ name: g.name, betrag: g.betrag, mitglieder: g.mitglieder.length })),
    einzel: S.personen.map(p => ({ name: p.name, betrag: stand[p.id] ?? 0 })),
    ueberweisungen: vorschlag,
  });
  // auch gelöschte Einträge dieses Monats werden mit abgeschlossen, damit sie nicht später in den Monat zurückkehren
  await finanz().setzeEintraege(imMonat.map(e => ({ ...e, abschluss: id })));
  neuerAbschluss = id;
  geheZu('finanzen', 'archiv');
  zeichne();
}

async function abschlussWiederOeffnen(id) {
  const ok = await bestaetige(t('app.ab.wiederOeffnenTitel'), `<p>${esc(t('app.ab.wiederOeffnenText'))}</p>`, t('app.ab.wiederOeffnen'));
  if (!ok) return;
  const betroffen = S.eintraege.filter(e => e.abschluss === id).map(e => { const { abschluss, ...rest } = e; return rest; });
  await finanz().setzeEintraege(betroffen);
  await finanz().loescheAbschluss(id);
  geheZu('finanzen', 'abrechnung');
  zeichne();
}

// ---------- Daten: Import, Sicherung ----------

async function csvEinlesen(datei) {
  const text = await datei.text();
  const r = flatasticZuEintraegen(parseCsv(text), S.personen, S.eintraege, S.abschluesse.map(a => a.monat));
  if (r.formatFalsch) return meldung(t('app.es.csvImport'), `<p>${esc(t('app.import.formatFalsch'))}</p>`);
  if (r.unbekannt.length) return meldung(t('app.es.csvImport'), `<p>${esc(t('app.import.unbekannt', { namen: r.unbekannt.join(', ') }))}</p>`);
  if (!r.neu.length) return meldung(t('app.es.csvImport'), `<p>${esc(t('app.import.nichtsNeu', { doppelt: r.doppelt }))}</p>`);
  const sum = r.neu.reduce((s, e) => s + e.betrag, 0);
  const zr = zeitraum(r.neu);
  const ok = await bestaetige(t('app.es.csvImport'), `<p>${esc(t('app.import.frage', {
    anzahl: r.neu.length, summe: geld(sum), von: datumKurz(zr.von), bis: datumKurz(zr.bis), doppelt: r.doppelt, gesperrt: r.gesperrt, fehlerhaft: r.fehlerhaft,
  }))}</p>`, t('app.import.ok'));
  if (!ok) return;
  const jetzt = new Date().toISOString();
  const neu = [];
  for (const e of r.neu) neu.push({ ...e, id: neueId(), nr: await finanz().neueNr(), angelegtVon: e.zahler, angelegtAm: jetzt });
  await finanz().setzeEintraege(neu);
  geheZu('finanzen', 'uebersicht');
  zeichne();
}

function sicherungExportieren() {
  const blob = new Blob([JSON.stringify(speicher.daten(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `haushalt-sicherung-${heute()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function sicherungEinlesen(datei) {
  let neu;
  try { neu = JSON.parse(await datei.text()); } catch { neu = null; }
  if (!neu || !Array.isArray(neu.eintraege) || !Array.isArray(neu.personen)) {
    return meldung(t('app.es.sicherungImport'), `<p>${esc(t('app.sicherung.ungueltig'))}</p>`);
  }
  const ok = await bestaetige(t('app.es.sicherungImport'), `<p>${esc(t('app.sicherung.frage', { anzahl: neu.eintraege.length }))}</p>`, t('app.sicherung.ok'), true);
  if (ok && !FT) await speicher.ersetzeAlles(neu);
}

// ---------- Zurück-Taste ----------
// Jede Seitenänderung (unten/oben) und jeder geöffnete Dialog bekommt einen Eintrag im Verlauf.
// So geht „Zurück“ (Handy-Taste oder Wischgeste) eine Seite zurück bzw. schließt den Dialog, statt die App zu verlassen.

const dlg = $('#dlg');
let ausstehend = 0; // selbst ausgelöste history.back()-Schritte, auf die noch gewartet wird
let nachBack = []; // Verlaufs-Einträge, die erst nach diesen Schritten angelegt werden dürfen
let dlgZaehler = 0;
const nachHistory = f => { if (ausstehend > 0) nachBack.push(f); else f(); };
function zurueck() { ausstehend++; history.back(); }

function geheZu(b, tb) {
  const geaendert = b !== bereich || tb !== tab;
  bereich = b; tab = tb;
  merkeOrt();
  if (geaendert) nachHistory(() => history.pushState({ b, t: tb }, ''));
}

const showModalOriginal = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function () {
  showModalOriginal.call(this);
  const id = ++dlgZaehler;
  let gepusht = false;
  this._eintrag = id;
  nachHistory(() => { if (this._eintrag === id) { history.pushState({ dlg: id }, ''); gepusht = true; } });
  this.addEventListener('close', () => {
    if (this._eintrag !== id) return;
    this._eintrag = 0;
    if (gepusht) zurueck(); // Dialog per Knopf geschlossen: den Verlaufs-Eintrag wieder entfernen
  }, { once: true });
};

window.addEventListener('popstate', ev => {
  if (ausstehend > 0) {
    ausstehend--;
    if (!ausstehend) { const f = nachBack; nachBack = []; f.forEach(x => x()); }
    return;
  }
  const offen = [$('#bestaetigung'), $('#abtwahl'), dlg].find(d => d.open);
  if (offen) { offen._eintrag = 0; offen.close(); return; } // „Zurück“ schließt den obersten Dialog
  const s = ev.state;
  if (s?.dlg) { zurueck(); return; } // übrig gebliebener Dialog-Eintrag: überspringen
  if (s?.b) { bereich = s.b; tab = s.t; merkeOrt(); neuerAbschluss = null; zeichne(); window.scrollTo(0, 0); }
});
history.replaceState({ b: bereich, t: tab }, '');

// ---------- Ereignisse ----------

document.addEventListener('click', async ev => {
  const knopf = ev.target.closest('[data-aktion]');
  const nav = ev.target.closest('#leiste [data-bereich]');
  if (nav) { geheZu(nav.dataset.bereich, tab); neuerAbschluss = null; zeichne(); window.scrollTo(0, 0); return; }
  const reiter = ev.target.closest('#tabs [data-tab]');
  if (reiter) { geheZu(bereich, reiter.dataset.tab); neuerAbschluss = null; zeichne(); window.scrollTo(0, 0); return; }
  if (ev.target.closest('#neuKnopf')) return oeffneFormular(null);
  if (!knopf) return;
  const d = knopf.dataset;
  switch (d.aktion) {
    case 'eintrag': return oeffneFormular(d.id);
    case 'abschluss-teilen': {
      const a = S.abschluesse.find(x => x.id === d.id);
      if (!a) return;
      const eintr = sortiert(S.eintraege.filter(e => e.abschluss === a.id && !e.geloescht)).reverse();
      try { await navigator.share({ title: t('app.mail.betreff', { name: a.bezeichnung }), text: abschlussText(a, eintr, name) }); } catch { /* abgebrochen */ }
      return;
    }
    case 'monat-abschliessen': return monatAbschliessen(d.monat);
    case 'abschluss-oeffnen': return abschlussWiederOeffnen(d.id);
    case 'wiederherstellen': {
      const e = S.eintraege.find(x => x.id === d.id);
      if (e) await finanz().setzeEintrag({ ...e, geloescht: false });
      return;
    }
    case 'endgueltig': {
      if (await bestaetige(t('app.es.endgueltigTitel'), `<p>${esc(t('app.es.endgueltigText'))}</p>`, t('app.loeschen'), true)) await finanz().loescheEintragEndgueltig(d.id);
      return;
    }
    case 'person-neu': {
      const feld = $('#neuePerson');
      const n = feld.value.trim();
      if (!n) return;
      await speicher.setzeEinstellungen({ personen: [...S.personen, neuePerson(n, S.personen)] });
      return;
    }
    case 'einladen': return einladen($('#einlMail').value, $('#einlPerson').value, $('#einlFehler'));
    case 'einladen-person': {
      const karte = knopf.closest('.hh-person');
      return einladen($('.hh-mail', karte).value, d.person, $('.hh-fehler', karte));
    }
    case 'person-auf': {
      const bearb = $('.hh-bearb', knopf.closest('.hh-person'));
      bearb.hidden = !bearb.hidden;
      knopf.setAttribute('aria-expanded', String(!bearb.hidden));
      if (bearb.hidden) personOffen.delete(d.person); else personOffen.add(d.person);
      return;
    }
    case 'einladung-teilen': return teileEinladung(d.mail);
    case 'mitglied-entfernen': {
      const selbst = d.mail === (speicher.benutzer()?.email ?? '').toLowerCase();
      if (await bestaetige(t('app.mit.entfernenTitel'), `<p>${esc(t(selbst ? 'app.mit.entfernenSelbst' : 'app.mit.entfernenText', { mail: d.mail }))}</p>`, t('app.mit.entfernen'), true)) {
        const rest = { ...(S.mitglieder ?? {}) };
        delete rest[d.mail];
        await speicher.setzeMitglieder(rest);
        if (selbst) { await speicher.abmelden(); location.reload(); }
      }
      return;
    }
    case 'abmelden': await speicher.abmelden(); location.reload(); return;
    case 'zu-lokal': setzeModus('lokal'); location.reload(); return;
    case 'zu-cloud': setzeModus('cloud'); location.reload(); return;
    case 'csv-import': return $('#dateiCsv').click();
    case 'sicherung-import': return $('#dateiSicherung').click();
    case 'sicherung-export': return sicherungExportieren();
    case 'ftest-an': {
      if (await bestaetige(t('app.ftest.anTitel'), `<p>${esc(t('app.ftest.anText'))}</p>`, t('app.ftest.anJa'))) finanzTestEin();
      return;
    }
    case 'ftest-neu': finanzTestEin(); return;
    case 'ftest-ende': finanzTestVerwerfen(); zeichne(); return;
    case 'alles-loeschen': {
      if (FT) return;
      if (await bestaetige(t('app.es.allesLoeschenTitel'), `<p>${esc(t(modus === 'cloud' ? 'app.es.allesLoeschenTextCloud' : 'app.es.allesLoeschenText'))}</p>`, t('app.es.allesLoeschenOk'), true)) { await speicher.ersetzeAlles(null); einrichtung(); }
    }
  }
});

document.addEventListener('keydown', ev => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('[data-aktion="eintrag"]')) { ev.preventDefault(); ev.target.click(); }
});

document.addEventListener('input', ev => {
  if (ev.target.id === 'suche') { suchtext = ev.target.value; filtereListe(); }
});

document.addEventListener('change', async ev => {
  const el = ev.target;
  if (el.id === 'ichWahl') {
    ich = el.value || null;
    if (FT) setzeTestIch(ich); else if (ich) localStorage.setItem(ICH_KEY, ich); else localStorage.removeItem(ICH_KEY);
    zeichne();
  }
  else if (el.id === 'debugModus') await debugSchalten(el.checked);
  else if (el.id === 'kontoAktiv') await finanz().setzeEinstellungen({ kontoAktiv: el.checked });
  else if (el.id === 'testmodus') await speicher.setzeEinstellungen({ testmodus: el.checked });
  else if (el.id === 'kategorien') await finanz().setzeEinstellungen({ kategorien: el.value.split('\n').map(s => s.trim()).filter(Boolean) });
  else if (el.id === 'sprachWahl') setzeSprache(el.value);
  else if (el.classList.contains('personEmail')) {
    await speicher.setzeEinstellungen({ personen: S.personen.map(p => (p.id === el.dataset.person ? { ...p, email: el.value.trim() } : p)) });
  } else if (el.classList.contains('personGruppe')) {
    const ich_ = S.personen.find(p => p.id === el.dataset.person);
    const partner = S.personen.find(p => p.id === el.value);
    let neu;
    if (partner) neu = gruppeVon(partner);
    else neu = S.personen.some(q => q.id !== ich_.id && gruppeVon(q) === ich_.id) ? ich_.id + '-' + neueId() : ich_.id;
    await speicher.setzeEinstellungen({ personen: S.personen.map(p => (p.id === ich_.id ? { ...p, gruppe: neu } : p)) });
  } else if (el.classList.contains('personName')) {
    const n = el.value.trim();
    if (n) await speicher.setzeEinstellungen({ personen: S.personen.map(p => (p.id === el.dataset.person ? { ...p, name: n } : p)) });
  } else if (el.id === 'dateiCsv' && el.files[0]) { await csvEinlesen(el.files[0]); el.value = ''; }
  else if (el.id === 'dateiSicherung' && el.files[0]) { await sicherungEinlesen(el.files[0]); el.value = ''; }
});

document.addEventListener('toggle', ev => {
  const key = ev.target.dataset?.auf;
  if (key) { if (ev.target.open) aufgeklappt.add(key); else aufgeklappt.delete(key); }
}, true);

// Auf der Einkaufsseite zeichnet sich nur die Einkaufsliste selbst neu (einkauf-ui.js), sonst ginge beim Tippen die Tastatur zu,
// sobald jemand anderes etwas einträgt.
speicher.beiAenderung(() => { if (FT && !speicher.debug()) FT = null; ladeS(); festeWahl(); if (bereich !== 'einkaufen') zeichne(); }); // die Zuordnung Konto → Person kommt mit den Daten

// ---------- Start ----------

// Neue Person mit einer Kennung, die aus dem Namen gebildet wird (ohne Umlaute/Sonderzeichen, einmalig)
function neuePerson(n, vorhandene) {
  let id = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'p';
  while (vorhandene.some(p => p.id === id)) id += '2';
  return { id, name: n, email: '', gruppe: id };
}

// Erster Start: nach den Namen im Haushalt fragen (oder eine Sicherung einspielen). Gibt true zurück, wenn der Dialog offen ist.
function einrichtung() {
  if (S.personen.length) return false;
  dlg.innerHTML = `<h2>${esc(t('app.start.titel'))}</h2><p class="hinweis">${esc(t(modus === 'cloud' ? 'app.mockupHinweisCloud' : 'app.mockupHinweis'))}</p><p>${esc(t('app.start.text'))}</p>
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
function abschlussEinrichtung() {
  dlg.oncancel = null; dlg.onclose = null; dlg.onkeydown = null; dlg.onclick = null; dlg.onchange = null;
  if (dlg.open) dlg.close();
  ichAbfragen();
}

function ichAbfragen() {
  if (ich && personenIds().includes(ich)) return;
  const d = $('#bestaetigung');
  d.innerHTML = `<form method="dialog"><h2>${esc(t('app.ich.titel'))}</h2><p>${esc(t('app.ich.text'))}</p>
    <div class="chips">${S.personen.map(p => `<button class="chip" value="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div></form>`;
  d.onclose = () => {
    if (d.returnValue) { ich = d.returnValue; localStorage.setItem(ICH_KEY, ich); zeichne(); }
  };
  d.returnValue = '';
  d.showModal();
}

// ---------- Start: Anmeldung (nur mit gemeinsamer Datenbank) ----------

// Zeigt statt der App eine Anmeldeseite und wartet, bis es klappt (oder man auf „nur lokal“ umstellt).
function anmeldeSeite(status) {
  document.body.classList.add('anmeldung');
  const nutzer = speicher.benutzer();
  const texte = {
    anmelden: [t('app.login.text'), 'anmelden'],
    verboten: [t('app.login.verboten', { email: nutzer?.email ?? '?' }), 'anderes'],
    fehler: [t('app.login.fehler'), 'nochmal'],
  }[status];
  $('#inhalt').innerHTML = `<section class="karte login"><img src="icon-192.png" alt="" width="96" height="96">
    <h2>${esc(t('app.start.titel'))}</h2><p class="slogan">${esc(t('app.slogan'))}</p>
    <p class="hinweis">${esc(t(modus === 'cloud' ? 'app.mockupHinweisCloud' : 'app.mockupHinweis'))}</p><p>${esc(texte[0])}</p>
    <button class="prim breit" data-l="${texte[1]}">${esc(t(texte[1] === 'anmelden' ? 'app.login.google' : texte[1] === 'anderes' ? 'app.login.anderes' : 'app.login.nochmal'))}</button>
    <button class="sek breit" data-l="lokal">${esc(t('app.login.lokal'))}</button></section>`;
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

async function start() {
  uebersetzeSeite();
  $('#kopfVersion').textContent = 'v' + (self.APP_VERSION ?? ''); // nur in der Entwicklungsphase: Version neben der Plakette (später wieder entfernen)
  baueLeiste();
  speicher.beiFehler(err => meldung(t('app.cloud.fehlerTitel'), `<p>${esc(t('app.cloud.fehlerText', { code: err?.code ?? '?' }))}</p>`));
  let status = await speicher.init();
  while (status !== 'bereit') status = await anmeldeSeite(status);
  document.body.classList.remove('anmeldung');
  if (speicher.debug() && testGemerkt()) { // Testmodus nach dem Neuladen weiterführen
    FT = testFortsetzen(kontoKennung(), testGeaendert);
    if (FT) ich = testIch() ?? ich; else testBeenden();
  }
  ladeS();
  festeWahl();
  const vorschlag = speicher.vorschlagPerson();
  if (!ich && vorschlag && personenIds().includes(vorschlag)) { ich = vorschlag; localStorage.setItem(ICH_KEY, ich); }
  zeichne();
  if (!einrichtung()) ichAbfragen();
}
einkaufInit({ neuZeichnen: zeichne, bestaetige, meldung });
start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
