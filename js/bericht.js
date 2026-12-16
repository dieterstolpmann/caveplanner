// Text zum Abschluss für E-Mail und „Teilen“. Keine Oberfläche, nur Text.
import { t, geld, datumKurz, monatUeberschrift } from './i18n.js';

export function standText(v) {
  if (v > 0) return t('app.bekommt', { betrag: geld(v) });
  if (v < 0) return t('app.schuldet', { betrag: geld(-v) });
  return t('app.ausgeglichen');
}

// Kurzfassung (für die E-Mail) – mit voller Liste der Einträge, wenn „eintraege“ übergeben wird.
export function abschlussText(a, eintraege = null, nameVon = id => id) {
  const zeilen = [
    t('app.mail.kopf', { name: a.bezeichnung, von: datumKurz(a.von), bis: datumKurz(a.bis), anzahl: a.anzahl }),
    '',
    t('app.mail.staende'),
    ...a.gruppen.map(g => `${g.name}: ${standText(g.betrag)}`),
    '',
    ...(a.uebertrag
      ? [t('app.ab.uebertragen', { datum: datumKurz(a.uebertrag.am) }) + ':',
        ...a.uebertrag.liste.map(u => `${t('app.ei.schuldet', { wer: u.vonName, an: u.anName })}: ${geld(u.betrag)}`)]
      : [t('app.mail.ausgleich'), ...(a.ueberweisungen.length
      ? a.ueberweisungen.map(u => `${t('app.ue.ueberweist', { von: u.vonName, an: u.anName })}: ${geld(u.betrag)}`)
      : [t('app.mail.nichts')])]),
  ];
  if (a.gruppen.some(g => g.mitglieder > 1)) {
    zeilen.push('', t('app.mail.einzel'), ...a.einzel.map(p => `${p.name}: ${standText(p.betrag)}`));
  }
  if (eintraege) {
    zeilen.push('', t('app.mail.eintraege'));
    for (const e of eintraege) {
      const was = e.uebertrag ? `${t('app.ei.uebertrag', { monat: monatUeberschrift(e.herkunft + '-01') })} (${t('app.ei.schuldet', { wer: nameVon(e.an), an: nameVon(e.von) })})`
        : e.typ === 'ausgleich' ? t('app.ei.ausgleichTitel', { von: nameVon(e.von), an: nameVon(e.an) }) : e.titel;
      const wer = e.typ === 'ausgleich' ? '' : ` (${nameVon(e.zahler)})`;
      zeilen.push(`${datumKurz(e.datum)}  ${was}${wer}  ${e.typ === 'einnahme' ? '+' : ''}${geld(e.betrag)}`);
    }
  }
  return zeilen.join('\n');
}

// mailto:-Verknüpfung: öffnet die Mail-App mit Empfängern, Betreff und Text.
export function mailLink(a, personen) {
  const an = personen.map(p => (p.email ?? '').trim()).filter(Boolean).join(',');
  const betreff = t('app.mail.betreff', { name: a.bezeichnung });
  const text = abschlussText(a).replace(/\n/g, '\r\n');
  return `mailto:${an}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`;
}
