// Haushalt (Teil der Menü-Seite): Konto, Personen und wer hinein darf.
import { t, datumKurz } from './i18n.js';
import { gruppeVon } from './rechnen.js';
import { speicher, modus, setzeModus } from './speicher.js';
import { FREMDE_KOPIE } from './installation.js';
import { STIFT } from './icons.js';
import { $, esc, S, FT, ich, neueId, personenIds, aufgeklappt, bestaetige, meldung } from './gemeinsam.js';

const personOffen = new Set(); // aufgeklappte Personen sollen ein Neuzeichnen überstehen

// In der Produktivversion bestimmt das Google-Konto, wer man ist; im Testmodus (und lokal) wählt man selbst.
export function festePerson() {
  if (FT) return null;
  const p = speicher.meinePerson();
  return p && personenIds().includes(p) ? p : null;
}

// Nur für das Testkonto bei eingeschaltetem Debug Mode, ganz unten im Menü
export function debugOptionen() {
  if (modus !== 'cloud' || !speicher.debug()) return '';
  return `<section class="karte"><label class="schalter testfkt"><input type="checkbox" id="testmodus" ${S.testmodus ? 'checked' : ''}> ${esc(t('app.konto.testmodus'))}</label>
    <p class="leise testfkt">${esc(t(S.testmodus ? 'app.konto.testmodusAn' : 'app.konto.testmodusAus'))}</p></section>`;
}

export function kontoKarte() {
  const nutzer = speicher.benutzer();
  if (modus === 'cloud') {
    return `<section class="karte">
      <p>${esc(t('app.konto.angemeldet', { email: nutzer?.email ?? '?' }))}</p>
      ${speicher.debug() ? '' : `<p class="leise">${esc(t(speicher.meinePerson() ? 'app.konto.testmodusAus' : 'app.konto.nichtZugeordnet'))}</p>`}
      <div class="reihe"><button class="sek" data-aktion="abmelden">${esc(t('app.konto.abmelden'))}</button>
      <button class="sek" data-aktion="zu-lokal">${esc(t('app.konto.zuLokal'))}</button></div></section>`;
  }
  return `<section class="karte"><p class="leise">${esc(t('app.konto.lokal'))}</p>
    ${FREMDE_KOPIE ? `<button type="button" class="sek breit" data-anleitung>${esc(t('anleitung.link'))}</button>`
      : `<button class="sek breit" data-aktion="zu-cloud">${esc(t('app.konto.zuCloud'))}</button>`}</section>`;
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
export const personenMitMail = () => {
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

export function haushaltKarte() {
  const cloud = modus === 'cloud';
  const { je, ohne } = cloud ? zugaenge() : { je: {}, ohne: [] };
  const meine = [cloud && S.konten?.[meineMail()], cloud && S.mitglieder?.[meineMail()]?.person, ich].find(x => x && personenIds().includes(x)) ?? null;
  const reihe = [...S.personen].sort((a, b) => (b.id === meine) - (a.id === meine));
  let h = `<section class="karte haushalt">`;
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

// Neue Person mit einer Kennung, die aus dem Namen gebildet wird (ohne Umlaute/Sonderzeichen, einmalig)
export function neuePerson(n, vorhandene) {
  let id = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'p';
  while (vorhandene.some(p => p.id === id)) id += '2';
  return { id, name: n, email: '', gruppe: id };
}

export const haushaltAktionen = {
  'person-neu': async () => {
    const n = $('#neuePerson').value.trim();
    if (!n) return;
    await speicher.setzeEinstellungen({ personen: [...S.personen, neuePerson(n, S.personen)] });
  },
  'einladen': () => einladen($('#einlMail').value, $('#einlPerson').value, $('#einlFehler')),
  'einladen-person': (d, knopf) => {
    const karte = knopf.closest('.hh-person');
    return einladen($('.hh-mail', karte).value, d.person, $('.hh-fehler', karte));
  },
  'person-auf': (d, knopf) => {
    const bearb = $('.hh-bearb', knopf.closest('.hh-person'));
    bearb.hidden = !bearb.hidden;
    knopf.setAttribute('aria-expanded', String(!bearb.hidden));
    if (bearb.hidden) personOffen.delete(d.person); else personOffen.add(d.person);
  },
  'einladung-teilen': d => teileEinladung(d.mail),
  'mitglied-entfernen': async d => {
    const selbst = d.mail === (speicher.benutzer()?.email ?? '').toLowerCase();
    if (await bestaetige(t('app.mit.entfernenTitel'), `<p>${esc(t(selbst ? 'app.mit.entfernenSelbst' : 'app.mit.entfernenText', { mail: d.mail }))}</p>`, t('app.mit.entfernen'), true)) {
      const rest = { ...(S.mitglieder ?? {}) };
      delete rest[d.mail];
      await speicher.setzeMitglieder(rest);
      if (selbst) { await speicher.abmelden(); location.reload(); }
    }
  },
  'abmelden': async () => { await speicher.abmelden(); location.reload(); },
  'zu-lokal': () => { setzeModus('lokal'); location.reload(); },
  'zu-cloud': () => { setzeModus('cloud'); location.reload(); },
};

export async function haushaltAenderung(el) {
  if (el.classList.contains('personEmail')) {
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
  }
}
