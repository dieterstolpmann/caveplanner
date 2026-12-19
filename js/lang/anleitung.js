// Texte der Einrichtungs-Anleitung (Schlüssel beginnen mit "anleitung.").
// Die Menü-Namen von Google und GitHub können sich ändern – dann hier nachziehen.
const link = (adresse, text) => `<a href="${adresse}" target="_blank" rel="noopener">${text}</a>`;

export default {
  de: {
    'anleitung.titel': 'Eigenen Haushalt einrichten',
    'anleitung.link': 'Eigenen Haushalt einrichten',
    'anleitung.lokal': 'Nur lokal ausprobieren',
    'anleitung.schliessen': 'Schließen',
    'anleitung.fehlerMail': 'Bitte zuerst deine Google-Adresse eintragen.',
    'anleitung.fehlerRegeln': 'Die Regel-Datei konnte nicht geladen werden. Öffne die Datei firestore.rules in deiner Kopie auf GitHub.',
    'anleitung.kopiert': '✓ Kopiert. Jetzt bei Firebase einfügen.',
    'anleitung.vonHand': 'Automatisches Kopieren ging nicht. Bitte den Text unten markiert kopieren.',

    'anleitung.text': `
      <p>Damit mehrere Personen dieselben Listen sehen, braucht dein Haushalt eine eigene Kopie der App und eine eigene Datenbank. Du brauchst <b>keine Programmierkenntnisse</b>, am besten aber einen Computer.</p>
      <p><b>Nötig:</b> ein GitHub-Konto, ein Google-Konto und etwa 30 bis 45 Minuten.<br><b>Kosten:</b> keine. Googles Tarif „Spark“ verlangt kein Zahlungsmittel und reicht für einen Haushalt. Verknüpfe das Projekt nicht mit einem Rechnungskonto: Damit wechselt es in den Bezahltarif.</p>
      <p><b>So hängt es zusammen:</b> GitHub liefert die App aus (das Programm), Googles Firebase bewahrt eure Daten auf, und die Regeln bestimmen, wer sie lesen und ändern darf.</p>

      <h3>Teil 1: Deine Kopie der App</h3>
      <p class="leise">Siehst du diese Anleitung schon unter deiner eigenen Adresse, sind Schritt 1 und 2 erledigt.</p>
      <p><b>1. Kopie anlegen.</b> Bei GitHub anmelden, ${link('https://github.com/dieterstolpmann/caveplanner', 'github.com/dieterstolpmann/caveplanner')} öffnen, oben rechts <b>Fork</b>, dann <b>Create fork</b>.</p>
      <p><b>2. Ins Netz stellen.</b> In deiner Kopie: <b>Settings</b> → <b>Pages</b>. Bei „Source“ <b>Deploy from a branch</b>, darunter <b>main</b> und <b>/ (root)</b>, dann <b>Save</b>. Nach ein paar Minuten läuft die App unter <b>https://DEINNAME.github.io/caveplanner/</b>.</p>

      <h3>Teil 2: Eure Datenbank bei Google</h3>
      <p><b>3. Projekt anlegen.</b> ${link('https://console.firebase.google.com', 'console.firebase.google.com')} öffnen und ein neues Projekt anlegen (Name frei). Google Analytics und den KI-Assistenten (Gemini) kannst du ausschalten. Lies die Bedingungen, die Google dabei bestätigen lässt: Dort kann eine Erklärung zur beruflichen Nutzung vorkommen.</p>
      <p><b>4. App anmelden.</b> Auf der Projekt-Übersicht das Symbol <b>&lt;/&gt;</b> (Web), einen Spitznamen eingeben, <b>App registrieren</b>. „Firebase Hosting“ brauchst du nicht. Du siehst jetzt den Block <b>firebaseConfig</b>. Lass ihn offen.</p>
      <p><b>5. Verbindung eintragen.</b> In deiner Kopie auf GitHub die Datei <b>js/firebase-config.js</b> öffnen, auf den <b>Stift</b> tippen, die sechs Werte zwischen den geschweiften Klammern durch deine ersetzen, dann <b>Commit changes</b>. Diese Werte sind nicht geheim; geschützt werden die Daten durch Schritt 9.</p>
      <p><b>6. Anmeldung einschalten.</b> In Firebase: <b>Security</b> → <b>Authentication</b> → <b>Sign-in method</b> → <b>Google</b> aktivieren, Support-Adresse wählen, speichern.</p>
      <p><b>7. Deine Adresse erlauben.</b> Bei Authentication unter <b>Settings</b> → <b>Authorized domains</b> → <b>Add domain</b>: <b>DEINNAME.github.io</b> (ohne https:// und ohne /caveplanner). Ohne diesen Schritt passiert beim Anmelden nichts.</p>
      <p><b>8. Datenbank anlegen.</b> <b>Databases &amp; Storage</b> → <b>Firestore</b> → <b>Create database</b>. Fragt Google nach einer Ausgabe („Edition“), nimm <b>Standard</b>. Als Ort etwas in deiner Nähe, zum Beispiel <b>eur3</b> für Europa (später nicht änderbar). Dann <b>Production mode</b>, nicht den Testmodus: Dort könnte jeder eure Daten lesen und ändern.</p>
      <p>Tabellen oder Felder musst du nicht anlegen. Die App legt beim ersten Start alles selbst an.</p>
      <p><b>9. Zugangsregeln eintragen.</b> Trage hier die Google-Adresse ein, mit der du dich anmelden wirst, und kopiere die fertigen Regeln:</p>
      <input id="anMail" type="email" inputmode="email" autocomplete="off" placeholder="name@gmail.com" aria-label="Deine Google-Adresse">
      <button type="button" class="sek breit" data-regeln>Regeln kopieren</button>
      <p id="anMeldung" role="status"></p>
      <textarea id="anRegeln" rows="6" readonly hidden></textarea>
      <p>Dann in Firestore den Reiter <b>Rules</b> öffnen, alles Vorhandene löschen, einfügen und <b>Publish</b> antippen. Die Adresse bleibt nur bei Firebase, sie gehört nicht in die öffentliche Datei auf GitHub.</p>

      <h3>Teil 3: Loslegen</h3>
      <p><b>10. Erster Start.</b> Deine Adresse (aus Schritt 2) öffnen, <b>Mit Google anmelden</b>, die Namen im Haushalt eingeben und dich selbst auswählen.</p>
      <p><b>11. Aufs Handy holen.</b> Android (Chrome): Menü ⋮ → <b>Zum Startbildschirm hinzufügen</b>. iPhone (Safari): <b>Teilen</b> → <b>Zum Home-Bildschirm</b>.</p>
      <p><b>12. Die anderen einladen.</b> In der App im <b>Menü</b> bei den <b>Bewohnern</b> bei der Person die Google-Adresse eintragen und <b>Einladen</b>.</p>

      <h3>Wenn es hakt</h3>
      <ul>
        <li><b>Beim Anmelden passiert nichts:</b> Schritt 7 fehlt, oder das Anmelde-Fenster wird blockiert.</li>
        <li><b>„… hat keinen Zugriff“:</b> Die Adresse in den Regeln stimmt nicht genau, oder die Person wurde nicht eingeladen. Punkte in der Adresse zählen mit.</li>
        <li><b>„Die Verbindung zur Datenbank hat nicht geklappt“:</b> Datenbank noch nicht angelegt (Schritt 8) oder Werte aus Schritt 5 falsch.</li>
        <li><b>Seite nicht erreichbar:</b> nach Schritt 2 noch ein paar Minuten warten. Bleibt es so, öffne in deiner Kopie den Reiter <b>Actions</b>, erlaube die Workflows und speichere Schritt 5 noch einmal.</li>
      </ul>

      <h3>Später</h3>
      <p>Neue Versionen holst du in deiner Kopie mit <b>Sync fork</b> → <b>Update branch</b>. <b>Wähle nie „Discard commits“</b>: Damit wären deine Werte aus Schritt 5 weg. Haben sich die Regeln geändert, wiederhole Schritt 9.</p>
      <p class="leise">Du bist dann der Betreiber: Du kannst technisch alle Daten sehen, auch private Listen. Sag das den anderen. CAVEplanner ist ein privates Projekt in Entwicklung, ohne Gewähr. Die Währung wählt ihr im Menü (Euro, Dollar, Pfund, Franken).</p>`,
  },
  en: {
    'anleitung.titel': 'Set up your own household',
    'anleitung.link': 'Set up your own household',
    'anleitung.lokal': 'Just try it locally',
    'anleitung.schliessen': 'Close',
    'anleitung.fehlerMail': 'Please enter your Google address first.',
    'anleitung.fehlerRegeln': 'The rules file could not be loaded. Open the file firestore.rules in your copy on GitHub.',
    'anleitung.kopiert': '✓ Copied. Now paste it into Firebase.',
    'anleitung.vonHand': 'Automatic copying did not work. Please copy the selected text below.',

    'anleitung.text': `
      <p>So that several people see the same lists, your household needs its own copy of the app and its own database. You need <b>no programming skills</b>, but ideally a computer.</p>
      <p><b>You need:</b> a GitHub account, a Google account and about 30 to 45 minutes.<br><b>Cost:</b> none. Google’s “Spark” plan needs no means of payment and is enough for a household. Do not add a billing account to the project: that switches it to the paid plan.</p>
      <p><b>How it fits together:</b> GitHub delivers the app (the program), Google’s Firebase keeps your data, and the rules say who may read and change it.</p>

      <h3>Part 1: Your copy of the app</h3>
      <p class="leise">If you are already reading this guide at your own address, steps 1 and 2 are done.</p>
      <p><b>1. Make a copy.</b> Sign in to GitHub, open ${link('https://github.com/dieterstolpmann/caveplanner', 'github.com/dieterstolpmann/caveplanner')}, tap <b>Fork</b> at the top right, then <b>Create fork</b>.</p>
      <p><b>2. Put it online.</b> In your copy: <b>Settings</b> → <b>Pages</b>. Under “Source” choose <b>Deploy from a branch</b>, below that <b>main</b> and <b>/ (root)</b>, then <b>Save</b>. After a few minutes the app runs at <b>https://YOURNAME.github.io/caveplanner/</b>.</p>

      <h3>Part 2: Your database at Google</h3>
      <p><b>3. Create a project.</b> Open ${link('https://console.firebase.google.com', 'console.firebase.google.com')} and create a new project (any name). You can switch off Google Analytics and the AI assistant (Gemini). Read the terms Google asks you to accept: they may include a statement about business use.</p>
      <p><b>4. Register the app.</b> On the project overview tap the <b>&lt;/&gt;</b> (Web) icon, enter a nickname, <b>Register app</b>. You do not need “Firebase Hosting”. You now see the block <b>firebaseConfig</b>. Keep it open.</p>
      <p><b>5. Enter the connection.</b> In your copy on GitHub open the file <b>js/firebase-config.js</b>, tap the <b>pencil</b>, replace the six values between the curly brackets with yours, then <b>Commit changes</b>. These values are not secret; your data is protected by step 9.</p>
      <p><b>6. Switch on sign-in.</b> In Firebase: <b>Security</b> → <b>Authentication</b> → <b>Sign-in method</b> → enable <b>Google</b>, choose a support address, save.</p>
      <p><b>7. Allow your address.</b> In Authentication under <b>Settings</b> → <b>Authorized domains</b> → <b>Add domain</b>: <b>YOURNAME.github.io</b> (without https:// and without /caveplanner). Without this step nothing happens when you sign in.</p>
      <p><b>8. Create the database.</b> <b>Databases &amp; Storage</b> → <b>Firestore</b> → <b>Create database</b>. If asked for an edition, choose <b>Standard</b>. As location pick one near you, for example <b>eur3</b> for Europe (it cannot be changed later). Then <b>Production mode</b>, not test mode: in test mode anyone could read and change your data.</p>
      <p>You do not have to create any tables or fields. The app creates everything itself at the first start.</p>
      <p><b>9. Enter the access rules.</b> Type the Google address you will sign in with and copy the finished rules:</p>
      <input id="anMail" type="email" inputmode="email" autocomplete="off" placeholder="name@gmail.com" aria-label="Your Google address">
      <button type="button" class="sek breit" data-regeln>Copy rules</button>
      <p id="anMeldung" role="status"></p>
      <textarea id="anRegeln" rows="6" readonly hidden></textarea>
      <p>Then open the <b>Rules</b> tab in Firestore, delete everything there, paste and tap <b>Publish</b>. The address stays with Firebase only; it does not belong in the public file on GitHub.</p>

      <h3>Part 3: Get started</h3>
      <p><b>10. First start.</b> Open your address (from step 2), <b>Sign in with Google</b>, enter the names in your household and choose yourself.</p>
      <p><b>11. Put it on your phone.</b> Android (Chrome): menu ⋮ → <b>Add to Home screen</b>. iPhone (Safari): <b>Share</b> → <b>Add to Home Screen</b>.</p>
      <p><b>12. Invite the others.</b> In the app under <b>Menu</b> → <b>residents</b> enter the Google address for the person and tap <b>Invite</b>.</p>

      <h3>If something goes wrong</h3>
      <ul>
        <li><b>Nothing happens when signing in:</b> step 7 is missing, or the sign-in window is being blocked.</li>
        <li><b>“… has no access”:</b> the address in the rules is not exactly right, or the person was not invited. Dots in the address count.</li>
        <li><b>“Could not connect to the database”:</b> database not created yet (step 8) or wrong values from step 5.</li>
        <li><b>Page not found:</b> wait a few minutes after step 2. If it stays that way, open the <b>Actions</b> tab of your copy and allow the workflows, then save step 5 again.</li>
      </ul>

      <h3>Later</h3>
      <p>Get new versions in your copy with <b>Sync fork</b> → <b>Update branch</b>. <b>Never choose “Discard commits”</b>: that would delete your values from step 5. If the rules have changed, repeat step 9.</p>
      <p class="leise">You are then the operator: technically you can see all data, including private lists. Tell the others. CAVEplanner is a private project in development, without warranty. You choose the currency in the menu (euro, dollar, pound, franc).</p>`,
  },
};
