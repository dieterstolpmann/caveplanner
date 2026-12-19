// Baustein „Finanzen“: Übersicht, Abrechnung, Archiv, Eintrags-Formular, Monatsabschluss, CSV-Import, Testmodus.
import {
  t, geld, geldMitVorzeichen, betragText, datumKurz, datumTag, monatUeberschrift, namenListe, WAEHRUNGEN, waehrungName, kategorieName,
} from './i18n.js';
import {
  KONTO, parseBetrag, teile, salden, gruppenStaende, gruppenAusgleich, offene, summen, zeitraum,
  monatVon, offeneMonate, abschliessbar, ersterTagNach, uebertragPosten,
} from './rechnen.js';
import { standText, mailLink, abschlussText } from './bericht.js';
import { parseCsv, flatasticZuEintraegen } from './import.js';
import { speicher } from './speicher.js';
import { testStarten, testFortsetzen, testGemerkt, testIch, testBeenden } from './finanz-test.js';
import {
  ICH_KEY, $, esc, dlg, S, FT, setzeFT, finanz, ladeS, ich, setzeIch, festeWahl, zeichne, geheZu, zeichneBeiDaten,
  heute, neueId, name, personenIds, bestaetige, meldung,
} from './gemeinsam.js';
import { personenMitMail, festePerson } from './haushalt.js';

export const FINANZ_TABS = ['uebersicht', 'abrechnung', 'archiv'];
let suchtext = '';
let neuerAbschluss = null; // frisch gemachter Kassensturz: in „Abschlüsse“ aufgeklappt

// Stand je gemeinsamem Konto (Gruppe), mit Namen wie „Anna und Ben“
const gruppenListe = stand => gruppenStaende(stand, S.personen).map(g => ({ ...g, name: namenListe(g.mitglieder.map(name)) }));
const meineGruppe = stand => gruppenListe(stand).find(g => g.mitglieder.includes(ich));
// Ändern und Löschen: nur eigene Einträge, solange noch kein Kassensturz gemacht wurde
const darfAendern = e => !e.abschluss && !e.uebertrag && !!ich && e.angelegtVon === ich;

// Finanzen → Übersicht: kurzer Stand und die offenen Einträge
function zeichneFinanzUebersicht() {
  const stand = salden(offene(S.eintraege), personenIds());
  let html = `<section class="karte kurz"><ul class="zeilen">${gruppenListe(stand).map(g =>
    `<li><span>${esc(g.name)}</span><strong class="${standKlasse(g.betrag)}">${esc(standText(g.betrag))}</strong></li>`).join('')}</ul></section>`;
  return html + zeichneEintraege();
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

const uebertragTitel = e => t('app.ei.uebertrag', { monat: monatUeberschrift(e.herkunft + '-01') });

// Eine Zeile in der Eintragsliste (auch im Abschluss-Archiv, dort ohne Antippen)
function eintragZeile(e, antippbar) {
  let titel;
  let unten;
  let betrag;
  let klasse = '';
  if (e.typ === 'ausgleich') {
    titel = e.uebertrag ? uebertragTitel(e) : t('app.ei.ausgleichTitel', { von: name(e.von), an: name(e.an) });
    unten = e.uebertrag ? `${datumTag(e.datum)} · ${t('app.ei.schuldet', { wer: name(e.an), an: name(e.von) })}` : datumTag(e.datum);
    betrag = geld(e.betrag);
    klasse = 'ausgleich';
  } else {
    titel = e.titel;
    const alle = personenIds().every(id => e.beteiligte.includes(id));
    const wer = e.typ === 'einnahme' ? t('app.ei.erhalten', { wer: name(e.zahler) }) : t('app.ei.gezahlt', { wer: name(e.zahler) });
    unten = [datumTag(e.datum), wer, e.zahler === KONTO ? '' : alle ? '' : t('app.ei.fuer', { namen: e.beteiligte.map(name).join(', ') }), kategorieName(e.kategorie)]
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
    const text = [e.titel, e.uebertrag && uebertragTitel(e), e.kategorie, kategorieName(e.kategorie), e.zahler && name(e.zahler), e.von && name(e.von), e.an && name(e.an)].join(' ').toLowerCase();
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
    if (a.uebertrag) {
      html += `<p class="leise">${esc(t('app.ab.uebertragen', { datum: datumKurz(a.uebertrag.am) }))}</p>`
        + zeilen(a.uebertrag.liste.map(v => `<li><span>${esc(t('app.ei.schuldet', { wer: v.vonName, an: v.anName }))}</span><strong>${esc(geld(v.betrag))}</strong></li>`));
    } else html += a.ueberweisungen.length
      ? zeilen(a.ueberweisungen.map(v => `<li><span>${esc(t('app.ue.ueberweist', { von: v.vonName, an: v.anName }))}</span><strong>${esc(geld(v.betrag))}</strong></li>`))
      : `<p class="leise">${esc(t('app.ue.nichts'))}</p>`;
    html += `<div class="knoepfe links"><a class="knopf prim" href="${esc(mailLink(a, personenMitMail()))}">${esc(t('app.ab.mail'))}</a>
      ${navigator.share ? `<button class="sek" data-aktion="abschluss-teilen" data-id="${esc(a.id)}">${esc(t('app.ab.teilen'))}</button>` : ''}</div>`;
    html += `<h3>${esc(t('app.ab.eintraege'))}</h3><ul class="eintraege">${eintr.map(e => eintragZeile(e, true)).join('')}</ul>`;
    html += `<button class="sek breit" data-aktion="abschluss-oeffnen" data-id="${esc(a.id)}">${esc(t('app.ab.wiederOeffnen'))}</button></details>`;
  }
  return html;
}

// ---------- Testmodus der Finanzen ----------

const kontoKennung = () => speicher.benutzer()?.email?.toLowerCase() ?? 'lokal';
const testGeaendert = () => { ladeS(); zeichneBeiDaten(); };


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
    if (e.kategorie) z += zeile(t('app.form.kategorie'), kategorieName(e.kategorie));
  }
  if (e.angelegtVon) z += zeile(t('app.view.angelegt'), name(e.angelegtVon));
  if (e.geaendertVon) z += zeile(t('app.view.geaendert'), name(e.geaendertVon));
  if (e.uebertrag) {
    z = zeile(t('app.view.art'), uebertragTitel(e)) + zeile(t('app.view.schuldet'), name(e.an)) + zeile(t('app.view.bekommt'), name(e.von))
      + zeile(t('app.form.betrag'), geld(e.betrag)) + zeile(t('app.form.datum'), datumKurz(e.datum));
  }
  const hinweis = e.uebertrag ? t('app.view.uebertrag') : e.abschluss ? t('app.view.gesperrt') : t('app.view.fremd', { wer: e.angelegtVon ? name(e.angelegtVon) : '?' });
  dlg.onclick = ev => { if (ev.target.closest('[data-f="schliessen"]')) dlg.close(); };
  dlg.oninput = null; dlg.onchange = null;
  dlg.innerHTML = `<h2>${esc(e.uebertrag ? t('app.ei.uebertragKurz') : e.typ === 'ausgleich' ? t('app.typ.ausgleich') : e.titel)}</h2><ul class="zeilen">${z}</ul>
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
    // Bezahlt wird nur als man selbst (oder vom Gemeinschaftskonto); nur im Testmodus ohne feste Person ist die Wahl frei.
    // Ein schon gespeicherter anderer Zahler bleibt beim Bearbeiten sichtbar.
    const fest = gruppe === 'zahler' ? festePerson() : null;
    const personen = fest ? S.personen.filter(p => p.id === fest || p.id === auswahl) : S.personen;
    const alle = mitKonto && S.kontoAktiv ? [...personen, { id: KONTO, name: t('app.konto') }] : personen;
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
          `<option value="${esc(k)}" ${kategorieName(k) === kategorieName(m.kategorie) ? 'selected' : ''}>${esc(kategorieName(k))}</option>`).join('')}</select>`;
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
  // Übertrag statt Überweisung: nur wenn es etwas auszugleichen gibt und der Folgemonat noch offen ist
  const am = ersterTagNach(monat);
  const uebertragbar = vorschlag.length > 0 && !S.abschluesse.some(a => a.monat === monatVon(am));
  const wahl = (wert, text, an) => `<label class="schalter"><input type="radio" name="ksWie" value="${wert}"${an ? ' checked' : ''}> <span>${esc(text)}</span></label>`;
  const wie = uebertragbar ? `<h3>${esc(t('app.ks.wie'))}</h3>${wahl('geld', t('app.ks.ueberweisen'), true)}${wahl('uebertrag', t('app.ks.uebertragen', { datum: datumKurz(am) }))}` : '';
  const ok = await bestaetige(t('app.ks.titel', { monat: bez }),
    `<p>${esc(t('app.ks.text', { monat: bez }))}</p>${staende}<h3>${esc(t('app.ab.ueberweisungen'))}</h3>${liste}${wie}`, t('app.ks.abschliessen'));
  if (!ok) return;
  const uebertragen = uebertragbar && $('#bestaetigung input[name=ksWie]:checked')?.value === 'uebertrag';
  const id = neueId();
  await finanz().setzeAbschluss({
    id, monat, datum: heute(), bezeichnung: bez, von: zr.von, bis: zr.bis, anzahl: aktiv.length,
    gruppen: gruppen.map(g => ({ name: g.name, betrag: g.betrag, mitglieder: g.mitglieder.length })),
    einzel: S.personen.map(p => ({ name: p.name, betrag: stand[p.id] ?? 0 })),
    ueberweisungen: uebertragen ? [] : vorschlag,
    ...(uebertragen ? { uebertrag: { am, posten: uebertragPosten(stand), liste: vorschlag.map(v => ({ vonName: v.vonName, anName: v.anName, betrag: v.betrag })) } } : {}),
  });
  // auch gelöschte Einträge dieses Monats werden mit abgeschlossen, damit sie nicht später in den Monat zurückkehren
  await finanz().setzeEintraege(imMonat.filter(e => !e.uebertrag).map(e => ({ ...e, abschluss: id })));
  neuerAbschluss = id;
  geheZu('finanzen', 'archiv');
  zeichne();
}

async function abschlussWiederOeffnen(id) {
  const a = S.abschluesse.find(x => x.id === id);
  if (!a) return;
  // Steckt der übertragene Betrag schon in einem neueren Abschluss, muss der zuerst weg – sonst würde er doppelt zählen
  const danach = a.uebertrag && S.abschluesse.find(b => b.monat === monatVon(a.uebertrag.am));
  if (danach) return meldung(t('app.ab.wiederOeffnen'), `<p>${esc(t('app.ab.erstNeueren', { monat: danach.bezeichnung }))}</p>`);
  const text = t('app.ab.wiederOeffnenText') + (a.uebertrag ? ' ' + t('app.ab.uebertragWeg') : '');
  const ok = await bestaetige(t('app.ab.wiederOeffnenTitel'), `<p>${esc(text)}</p>`, t('app.ab.wiederOeffnen'));
  if (!ok) return;
  const betroffen = S.eintraege.filter(e => e.abschluss === id && !e.uebertrag).map(e => { const { abschluss, ...rest } = e; return rest; });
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

// ---------- Teil der Menü-Seite ----------

function einstellungen() {
  const papierkorb = S.eintraege.filter(e => e.geloescht && !e.abschluss && e.angelegtVon === ich);
  let html = '';
  html += `<section class="karte"><h2>${esc(t('app.es.waehrung'))}</h2><p class="leise">${esc(t('app.es.waehrungHinweis'))}</p>${FT ? `<p class="leise testfkt">${esc(t('app.es.waehrungTest'))}</p>` : ''}
    <select id="waehrungWahl" aria-label="${esc(t('app.es.waehrung'))}"${FT ? ' disabled' : ''}>${WAEHRUNGEN.map(w => `<option value="${w}"${w === (S.waehrung ?? 'EUR') ? ' selected' : ''}>${esc(waehrungName(w))} (${w})</option>`).join('')}</select></section>`;
  html += `<section class="karte"><label class="schalter"><input type="checkbox" id="kontoAktiv" ${S.kontoAktiv ? 'checked' : ''}> ${esc(t('app.es.konto'))}</label></section>`;
  html += `<section class="karte"><h2>${esc(t('app.es.kategorien'))}</h2>
    <p class="leise">${esc(t('app.es.kategorienHinweis'))}</p>
    <textarea id="kategorien" rows="6">${esc(S.kategorien.map(kategorieName).join('\n'))}</textarea></section>`;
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
  return html;
}

// ---------- Baustein (Aufbau siehe bausteine.js) ----------

export const finanzen = {
  id: 'finanzen',
  block: 'app.es.blockFinanzen',
  tabs: tab => FINANZ_TABS.map(x =>
    `<button type="button" role="tab" data-tab="${x}" aria-selected="${x === tab}">${esc(t('app.tab.' + x))}</button>`).join(''),
  zeichne: tab => ({ uebersicht: zeichneFinanzUebersicht, abrechnung: zeichneUebersicht, archiv: zeichneAbschluesse })[tab](),
  nachZeichnen: tab => { if (tab === 'uebersicht') filtereListe(); },
  // Oben rechts: Stand des eigenen gemeinsamen Kontos
  kopfStand() {
    const ids = personenIds();
    if (!ich || !ids.includes(ich)) return null;
    return meineGruppe(salden(offene(S.eintraege), ids))?.betrag ?? 0;
  },
  neuKnopf: tab => tab === 'uebersicht',
  neu: () => oeffneFormular(null),
  marke: () => 'produktiv',
  einstellungen,
  aktionen: {
    'eintrag': d => oeffneFormular(d.id),
    'abschluss-teilen': async d => {
      const a = S.abschluesse.find(x => x.id === d.id);
      if (!a) return;
      const eintr = sortiert(S.eintraege.filter(e => e.abschluss === a.id && !e.geloescht)).reverse();
      try { await navigator.share({ title: t('app.mail.betreff', { name: a.bezeichnung }), text: abschlussText(a, eintr, name) }); } catch { /* abgebrochen */ }
    },
    'monat-abschliessen': d => monatAbschliessen(d.monat),
    'abschluss-oeffnen': d => abschlussWiederOeffnen(d.id),
    'wiederherstellen': async d => {
      const e = S.eintraege.find(x => x.id === d.id);
      if (e) await finanz().setzeEintrag({ ...e, geloescht: false });
    },
    'endgueltig': async d => {
      if (await bestaetige(t('app.es.endgueltigTitel'), `<p>${esc(t('app.es.endgueltigText'))}</p>`, t('app.loeschen'), true)) await finanz().loescheEintragEndgueltig(d.id);
    },
    'csv-import': () => $('#dateiCsv').click(),
  },
  eingabe(el) { if (el.id === 'suche') { suchtext = el.value; filtereListe(); } },
  async aenderung(el) {
    if (el.id === 'waehrungWahl') { await speicher.setzeEinstellungen({ waehrung: el.value }); ladeS(); zeichne(); } // gilt für alle, darum im Testmodus gesperrt
    else if (el.id === 'kontoAktiv') await finanz().setzeEinstellungen({ kontoAktiv: el.checked });
    else if (el.id === 'kategorien') await finanz().setzeEinstellungen({ kategorien: el.value.split('\n').map(s => s.trim()).filter(Boolean)
      .map(z => S.kategorien.find(k => kategorieName(k) === z) ?? z) }); // unveränderte Zeilen behalten den gespeicherten Namen
    else if (el.id === 'dateiCsv' && el.files[0]) { await csvEinlesen(el.files[0]); el.value = ''; }
  },
  seitenwechsel() { neuerAbschluss = null; },
  testGemerkt: () => testGemerkt(),
  testGespeichert: () => !!testFortsetzen(kontoKennung(), testGeaendert),
  testBereit: () => true,
  testEin() {
    if (FT) return;
    setzeFT(testFortsetzen(kontoKennung(), testGeaendert) ?? testStarten(speicher.daten(), kontoKennung(), testGeaendert));
    setzeIch(testIch() ?? ich);
    ladeS();
  },
  // Zurück zu den echten Daten, dabei auch wieder als die echte Person
  testAus() {
    if (!FT) return;
    setzeFT(null);
    setzeIch(localStorage.getItem(ICH_KEY));
    ladeS(); festeWahl();
  },
  testEnde: () => testBeenden(),
};
