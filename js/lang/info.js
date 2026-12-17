// Texte für „Über die App“: Über, Quellen und Lizenzen, Datenschutz (Schlüssel beginnen mit "info.").
// Neue Dienste, Bibliotheken oder fremde Symbole hier UND in THIRD-PARTY-NOTICES.txt nachtragen.
const link = (adresse, text) => `<a href="${adresse}" target="_blank" rel="noopener">${text}</a>`;
const REPO = 'https://github.com/dieterstolpmann/caveplanner';

export default {
  de: {
    'info.block': 'Über die App',

    'info.ueber.titel': 'Über CAVEplanner',
    'info.ueber.text': `
      <p><b>„Unsere Höhle im Griff“</b>: Haushaltskasse, Einkauf, Müllkalender, To-do-Liste und Notvorrat für alle, die zusammen wohnen.</p>
      <p>Idee und Gestaltung: <b>Dieter Stolpmann</b><br>Gebaut zusammen mit <b>Claude Code</b></p>
      <p>Quelltext und Lizenz (MIT):<br>${link(REPO, 'github.com/dieterstolpmann/caveplanner')}</p>
      <p class="leise">Entwicklungsversion: Die App wird noch gebaut. Alle Rechnungen ohne Gewähr.</p>`,

    'info.quellen.titel': 'Quellen und Lizenzen',
    'info.quellen.text': `
      <h3>Dienste</h3>
      <ul>
        <li>Anmeldung und gemeinsame Datenbank: ${link('https://firebase.google.com/', 'Firebase')} von Google (Authentication, Cloud Firestore)</li>
        <li>Auslieferung der App: ${link('https://pages.github.com/', 'GitHub Pages')}</li>
      </ul>
      <h3>Programmteile von anderen</h3>
      <ul>
        <li>${link('https://github.com/firebase/firebase-js-sdk', 'Firebase JavaScript SDK')} 11.10.0: Apache-2.0, darin protobuf unter BSD-3-Clause. Wird von Google geladen und steht nicht in unserem Quelltext.</li>
      </ul>
      <h3>Symbole und Gestaltung</h3>
      <ul>
        <li>Linien-Symbole: aus oder angelehnt an ${link('https://feathericons.com/', 'Feather Icons')} (MIT, © 2013–2023 Cole Bemis)</li>
        <li>Geldschein-Symbol bei „Finanzen“: nach ${link('https://lucide.dev/', 'Lucide')} (ISC, © 2026 Lucide Icons and Contributors)</li>
        <li>App-Symbol: mit KI erzeugt (Google Gemini). Auch Name und Farbwelt sind mit KI-Unterstützung entstanden.</li>
        <li>Schrift und Emojis: die deines Geräts, nichts mitgeliefert</li>
      </ul>
      <h3>Inhalte</h3>
      <ul>
        <li>Start-Vorschläge beim Einkaufen: eigene Zusammenstellung ohne Markennamen</li>
        <li>Abfuhrtermine: nicht mitgeliefert. Sie stammen aus der Datei eures Abfallbetriebs, die ihr selbst einspielt.</li>
      </ul>
      <p class="leise">Google, Firebase, GitHub und Flatastic sind Namen ihrer jeweiligen Inhaber. CAVEplanner ist kein Angebot dieser Firmen.</p>
      <p>Vollständige Lizenztexte: ${link('THIRD-PARTY-NOTICES.txt', 'THIRD-PARTY-NOTICES.txt')}</p>`,

    'info.ort.ursprung': 'in einer Datenbank in Europa',
    'info.ort.fremd': 'in der Datenbank eures Haushalts bei Google (den Ort habt ihr beim Einrichten gewählt)',
    'info.datenschutz.titel': 'Datenschutz in Kürze',
    'info.datenschutz.text': `
      <ul>
        <li><b>Anmeldung:</b> Firebase verarbeitet deinen Namen und deine E-Mail-Adresse aus dem Google-Konto, deine IP-Adresse und Angaben zum Browser. Der Anmeldedienst läuft in Rechenzentren in den USA.</li>
        <li><b>Eure Einträge</b> liegen {ort}. Zugang haben nur eingeladene Personen.</li>
        <li><b>„Privat“</b> heißt: für die anderen in der App ausgeblendet. Wer die Datenbank betreibt, kann technisch trotzdem alles sehen.</li>
        <li><b>Auf deinem Gerät</b> liegen Einstellungen und eine Kopie der Daten, damit die App auch ohne Netz funktioniert.</li>
        <li><b>Ohne Anmeldung</b> („Nur lokal ausprobieren“) bleiben die Einträge auf deinem Gerät.</li>
        <li><b>Beim Laden der App</b> speichert GitHub zur Sicherheit die IP-Adresse.</li>
        <li><b>Keine Werbung, keine Nutzungsauswertung.</b></li>
      </ul>`,
  },
};
