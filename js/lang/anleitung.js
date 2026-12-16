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
      <p><b>Nötig:</b> ein GitHub-Konto, ein Google-Konto und etwa 30 bis 45 Minuten.<br><b>Kosten:</b> keine. Googles Tarif „Spark“ verlangt kein Zahlungsmittel und reicht für einen Haushalt.</p>

      <h3>Teil 1: Deine Kopie der App</h3>
      <p class="leise">Siehst du diese Anleitung schon unter deiner eigenen Adresse, sind Schritt 1 und 2 erledigt.</p>
      <p><b>1. Kopie anlegen.</b> Bei GitHub anmelden, ${link('https://github.com/dieterstolpmann/caveplanner', 'github.com/dieterstolpmann/caveplanner')} öffnen, oben rechts <b>Fork</b>, dann <b>Create fork</b>.</p>
      <p><b>2. Ins Netz stellen.</b> In deiner Kopie: <b>Settings</b> → <b>Pages</b>. Bei „Source“ <b>Deploy from a branch</b>, darunter <b>main</b> und <b>/ (root)</b>, dann <b>Save</b>. Nach ein paar Minuten läuft die App unter <b>https://DEINNAME.github.io/caveplanner/</b>.</p>

      <h3>Teil 2: Eure Datenbank bei Google</h3>
      <p><b>3. Projekt anlegen.</b> ${link('https://console.firebase.google.com', 'console.firebase.google.com')} öffnen und ein neues Projekt anlegen (Name frei). Google Analytics kannst du ausschalten. Lies die Bedingungen, die Google dabei bestätigen lässt: Dort kann eine Erklärung zur beruflichen Nutzung vorkommen.</p>
      <p><b>4. App anmelden.</b> Auf der Projekt-Übersicht das Symbol <b>&lt;/&gt;</b> (Web), einen Spitznamen eingeben, <b>App registrieren</b>. „Firebase Hosting“ brauchst du nicht. Du siehst jetzt den Block <b>firebaseConfig</b>. Lass ihn offen.</p>
      <p><b>5. Verbindung eintragen.</b> In deiner Kopie auf GitHub die Datei <b>js/firebase-config.js</b> öffnen, auf den <b>Stift</b> tippen, die sechs Werte zwischen den geschweiften Klammern durch deine ersetzen, dann <b>Commit changes</b>. Diese Werte sind nicht geheim; geschützt werden die Daten durch Schritt 9.</p>
      <p><b>6. Anmeldung einschalten.</b> In Firebase: <b>Security</b> → <b>Authentication</b> → <b>Sign-in method</b> → <b>Google</b> aktivieren, Support-Adresse wählen, speichern.</p>
      <p><b>7. Deine Adresse erlauben.</b> Bei Authentication unter <b>Settings</b> → <b>Authorized domains</b> → <b>Add domain</b>: <b>DEINNAME.github.io</b> (ohne https:// und ohne /caveplanner). Ohne diesen Schritt passiert beim Anmelden nichts.</p>
      <p><b>8. Datenbank anlegen.</b> <b>Databases &amp; Storage</b> → <b>Firestore</b> → <b>Create database</b>. Als Ort etwas in Europa, zum Beispiel <b>eur3</b> (später nicht änderbar). Dann <b>Production mode</b>, nicht den Testmodus: Dort könnte jeder eure Daten lesen und ändern.</p>
      <p><b>9. Zugangsregeln eintragen.</b> Trage hier die Google-Adresse ein, mit der du dich anmelden wirst, und kopiere die fertigen Regeln:</p>
      <input id="anMail" type="email" inputmode="email" autocomplete="off" placeholder="name@gmail.com" aria-label="Deine Google-Adresse">
      <button type="button" class="sek breit" data-regeln>Regeln kopieren</button>
      <p id="anMeldung" role="status"></p>
      <textarea id="anRegeln" rows="6" readonly hidden></textarea>
      <p>Dann in Firestore den Reiter <b>Rules</b> öffnen, alles Vorhandene löschen, einfügen und <b>Publish</b> antippen. Die Adresse bleibt nur bei Firebase, sie gehört nicht in die öffentliche Datei auf GitHub.</p>

      <h3>Teil 3: Loslegen</h3>
      <p><b>10. Erster Start.</b> Deine Adresse (aus Schritt 2) öffnen, <b>Mit Google anmelden</b>, die Namen im Haushalt eingeben und dich selbst auswählen.</p>
      <p><b>11. Aufs Handy holen.</b> Android (Chrome): Menü ⋮ → <b>Zum Startbildschirm hinzufügen</b>. iPhone (Safari): <b>Teilen</b> → <b>Zum Home-Bildschirm</b>.</p>
      <p><b>12. Die anderen einladen.</b> In der App unter <b>Menü</b> → <b>Haushalt</b> bei der Person die Google-Adresse eintragen und <b>Einladen</b>.</p>

      <h3>Wenn es hakt</h3>
      <ul>
        <li><b>Beim Anmelden passiert nichts:</b> Schritt 7 fehlt, oder das Anmelde-Fenster wird blockiert.</li>
        <li><b>„… hat keinen Zugriff“:</b> Die Adresse in den Regeln stimmt nicht genau, oder die Person wurde nicht eingeladen. Punkte in der Adresse zählen mit.</li>
        <li><b>„Die Verbindung zur Datenbank hat nicht geklappt“:</b> Datenbank noch nicht angelegt (Schritt 8) oder Werte aus Schritt 5 falsch.</li>
        <li><b>Seite nicht erreichbar:</b> nach Schritt 2 noch ein paar Minuten warten.</li>
      </ul>

      <h3>Später</h3>
      <p>Neue Versionen holst du in deiner Kopie mit <b>Sync fork</b>; deine Werte aus Schritt 5 müssen erhalten bleiben. Haben sich die Regeln geändert, wiederhole Schritt 9.</p>
      <p class="leise">Du bist dann der Betreiber: Du kannst technisch alle Daten sehen, auch private Listen. Sag das den anderen. CAVEplanner ist ein privates Projekt in Entwicklung, ohne Gewähr.</p>`,
  },
};
