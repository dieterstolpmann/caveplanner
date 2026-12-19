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
      <p>MIT heißt: Du darfst die App kostenlos benutzen, kopieren, ändern und weitergeben, solange der Copyright-Hinweis stehen bleibt. Eine Gewährleistung gibt es nicht.</p>
      <p>Voller Lizenztext: ${link(REPO + '/blob/main/LICENSE', 'LICENSE')}</p>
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
        <li>Texte auf Deutsch und Englisch: mit KI-Unterstützung (Claude) geschrieben</li>
      </ul>
      <p class="leise">Google, Firebase, GitHub, Flatastic und andere Markennamen gehören ihren jeweiligen Inhabern. CAVEplanner ist kein Angebot dieser Firmen.</p>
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
        <li><b>Beim Laden der App</b> speichert GitHub zur Sicherheit die IP-Adresse. Mit gemeinsamer Datenbank lädt die App außerdem Programmteile von Google (www.gstatic.com), Google sieht die IP-Adresse also auch.</li>
        <li><b>Keine Werbung, keine Nutzungsauswertung.</b></li>
      </ul>`,
  },
  en: {
    'info.block': 'About the app',

    'info.ueber.titel': 'About CAVEplanner',
    'info.ueber.text': `
      <p><b>“Our cave under control”</b>: household kitty, shopping, waste calendar, to-do list and emergency pantry for everyone living together.</p>
      <p>Idea and design: <b>Dieter Stolpmann</b><br>Built together with <b>Claude Code</b></p>
      <p>Source code and licence (MIT):<br>${link(REPO, 'github.com/dieterstolpmann/caveplanner')}</p>
      <p>MIT means: you may use, copy, change and pass on the app free of charge, as long as the copyright notice stays. There is no warranty.</p>
      <p>Full licence text: ${link(REPO + '/blob/main/LICENSE', 'LICENSE')}</p>
      <p class="leise">Development version: the app is still being built. All calculations without guarantee.</p>`,

    'info.quellen.titel': 'Sources and licences',
    'info.quellen.text': `
      <h3>Services</h3>
      <ul>
        <li>Sign-in and shared database: ${link('https://firebase.google.com/', 'Firebase')} by Google (Authentication, Cloud Firestore)</li>
        <li>Delivery of the app: ${link('https://pages.github.com/', 'GitHub Pages')}</li>
      </ul>
      <h3>Components by others</h3>
      <ul>
        <li>${link('https://github.com/firebase/firebase-js-sdk', 'Firebase JavaScript SDK')} 11.10.0: Apache-2.0, including protobuf under BSD-3-Clause. It is loaded from Google and is not part of our source code.</li>
      </ul>
      <h3>Icons and design</h3>
      <ul>
        <li>Line icons: taken from or modelled on ${link('https://feathericons.com/', 'Feather Icons')} (MIT, © 2013–2023 Cole Bemis)</li>
        <li>Banknote icon for “Money”: after ${link('https://lucide.dev/', 'Lucide')} (ISC, © 2026 Lucide Icons and Contributors)</li>
        <li>App icon: generated with AI (Google Gemini). The name and colour scheme were also created with AI support.</li>
        <li>Fonts and emojis: those of your device, nothing is shipped</li>
      </ul>
      <h3>Contents</h3>
      <ul>
        <li>Starting suggestions for shopping: our own selection without brand-specific data</li>
        <li>Waste collection dates: not included. They come from your waste company’s file, which you load yourself.</li>
        <li>Texts in German and English: written with AI support (Claude)</li>
      </ul>
      <p class="leise">Google, Firebase, GitHub, Flatastic and other brand names belong to their respective owners. CAVEplanner is not offered by any of these companies.</p>
      <p>Full licence texts: ${link('THIRD-PARTY-NOTICES.txt', 'THIRD-PARTY-NOTICES.txt')}</p>`,

    'info.ort.ursprung': 'in a database in Europe',
    'info.ort.fremd': 'in your household’s database at Google (you chose its location during setup)',
    'info.datenschutz.titel': 'Privacy in brief',
    'info.datenschutz.text': `
      <ul>
        <li><b>Sign-in:</b> Firebase processes your name and email address from your Google account, your IP address and details about your browser. The sign-in service runs in data centres in the USA.</li>
        <li><b>Your entries</b> are stored {ort}. Only invited people have access.</li>
        <li><b>“Private”</b> means hidden from the others in the app. Whoever runs the database can technically still see everything.</li>
        <li><b>On your device</b> there are settings and a copy of the data, so the app also works without a network.</li>
        <li><b>Without sign-in</b> (“Just try it locally”) your entries stay on your device.</li>
        <li><b>When the app loads,</b> GitHub stores the IP address for security reasons. With the shared database, the app also loads program parts from Google (www.gstatic.com), so Google sees the IP address too.</li>
        <li><b>No advertising, no usage analytics.</b></li>
      </ul>`,
  },
};
