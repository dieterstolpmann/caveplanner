// Hilfetexte (Menü → Hilfe), je Teilbereich ein Abschnitt. Einfaches HTML; bei Änderungen an der Bedienung hier nachziehen.
export default {
  de: {
    'hilfe.titel': 'Hilfe',
    'hilfe.kopf.allgemein': 'Allgemein',
    'hilfe.kopf.finanzen': 'Finanzen',
    'hilfe.kopf.einkaufen': 'Einkaufen',
    'hilfe.kopf.muell': 'Müllkalender',
    'hilfe.kopf.todo': 'To-do',
    'hilfe.kopf.vorrat': 'Vorrat',
    'hilfe.kopf.eigen': 'Eigener Haushalt & Updates',
    'hilfe.text.allgemein': `
      <h3>Zurechtfinden</h3>
      <p>Unten wechselst du zwischen <b>Einkaufen</b>, <b>Finanzen</b>, <b>Müllkalender</b>, <b>To-do</b>, <b>Vorrat</b> und <b>Menü</b>.</p>
      <h3>Aktuell bleiben</h3>
      <p>Änderungen der anderen kommen von selbst an. Nach unten wischen lädt absichtlich nicht neu. Für eine neue Version schließt du die App ganz und öffnest sie wieder.</p>
      <h3>Haushalt</h3>
      <p>Im Menü hat jede Person einen eigenen Kasten. Mit dem Stift änderst du die Angaben. Zum Einladen brauchst du die genaue Google-Adresse. Die App verschickt selbst nichts: Teile den Einladungstext, zum Beispiel per WhatsApp.</p>
      <h3>Daten</h3>
      <p>„Sicherung speichern“ hebt eine Kopie von Finanzen und Haushalt auf. Einspielen und „Alle Daten löschen“ sind in der gemeinsamen Datenbank gesperrt. Einkaufslisten, Müllkalender, To-do-Liste und Vorrat sind bei beidem nicht dabei.</p>`,
    'hilfe.text.vorrat': `
      <h3>Soll und Bestand</h3>
      <p>Jeder Artikel hat eine Soll-Menge. Rechts in jeder Zeile stehen <b>−</b> und <b>+</b>: Mit − nimmst du eins aus dem Vorrat (es kommt zuerst das weg, was am frühesten abläuft; „Rückgängig“ steht kurz unten), mit + legst du etwas dazu. Ein Tipp auf den Namen öffnet den Artikel: oben steht, was da ist. Eine Zeile antippen ändert sie (Menge, Datum, Lagerort, Packungsgröße), <b>+ Dazulegen</b> legt Neues dazu, <b>Auf die Einkaufsliste</b> fragt, wie viel du brauchst (vorgeschlagen ist das Fehlende), und setzt es auf deine Einkaufsliste. Ware mit anderem Datum bekommt eine eigene Zeile. Mit dem Plus unten legst du neue Artikel an. Das Feld ganz oben sucht auf der Liste nach dem Namen und filtert alle drei Ansichten.</p>
      <h3>Nach Ablaufjahr filtern</h3>
      <p>Unter dem Suchfeld stehen die Jahre, in denen etwas abläuft. Ein Tipp auf ein Jahr zeigt nur diese Artikel, das früheste Datum zuerst (nur „2027“ zählt als Ende 2027). Angezeigt wird das Datum aus diesem Jahr. Nochmal tippen zeigt wieder alles.</p>
      <h3>Erfassen und Inventur</h3>
      <p>Über der Liste steht <b>„Der Reihe nach durchgehen“</b>: Die App zeigt dir einen Artikel nach dem anderen. Noch leere Artikel haben die Felder gleich offen, bei vorhandenem Bestand tippst du auf <b>„Stimmt, weiter“</b> oder korrigierst. Wer nur die Artikel mit Lücken durchgehen will, wählt vorher „Fehlt“.</p>
      <h3>Packungsgrößen</h3>
      <p>Gibt es denselben Artikel in verschiedenen Größen (Nudeln zu 500 g und zu 1 kg), tippst du im Artikel auf <b>„Packungsgrößen festlegen“</b> und trägst die <b>übliche Packung</b> ein (z. B. 500 g). Beim Dazulegen steht dann das Feld <b>Packungsgröße</b>: Tippst du dort „1 kg“, zählt diese Packung doppelt, und die Zeile heißt „1 Pack à 1 kg“.</p>
      <h3>Haltbarkeit eintippen</h3>
      <p><b>12-27</b> heißt Dezember 2027 (das Feld macht daraus „12-2027“), <b>2027</b> allein heißt Ende 2027, <b>15.03.2027</b> ist ein genauer Tag. Ohne Datum lässt du das Feld leer, der Knopf heißt dann „Ohne Datum dazulegen“.</p>
      <h3>Fehlt und Bald</h3>
      <p><b>Fehlt</b> zeigt, was unter der Soll-Menge liegt. <b>Bald</b> zeigt, was in den nächsten zwei Monaten abläuft oder schon über dem Datum ist. Das Mindesthaltbarkeitsdatum heißt nicht „verdorben“: erst prüfen, dann wegwerfen. <b>1 verbraucht</b> nimmt in der Bald-Liste ein Stück heraus.</p>`,
    'hilfe.text.eigen': `
      <h3>Mit eigenem Konto einrichten</h3>
      <p>Für einen anderen Haushalt braucht es eine eigene Kopie der App (GitHub-Konto) und eine eigene Datenbank (Google-Konto, Firebase). Die Anleitung führt Schritt für Schritt hindurch.</p>
      <button type="button" class="linkknopf" data-anleitung>Anleitung öffnen</button>
      <h3>Neue Versionen holen</h3>
      <p>In deiner Kopie auf GitHub <b>Sync fork</b> antippen. Deine Verbindungsdaten in <b>js/firebase-config.js</b> müssen dabei erhalten bleiben.</p>
      <h3>Datenbank aktualisieren</h3>
      <p>Haben sich die Regeln geändert (zuletzt für den <b>Vorrat</b>), wiederhole Schritt 9 der Anleitung: Adresse eintragen, Regeln kopieren, in Firebase unter <b>Firestore → Rules</b> alles ersetzen und <b>Publish</b> antippen. Sonst meldet die App beim neuen Bereich einen Fehler.</p>`,
    'hilfe.text.todo': `
      <h3>Eintragen</h3>
      <p>Tippe auf das Plus, schreib auf, was zu tun ist, und speichere. Alles andere ist freiwillig: <b>Bis wann</b>, <b>Wer</b> (ohne Auswahl: egal wer) und <b>Wiederholen</b>.</p>
      <h3>Abhaken und ändern</h3>
      <p>Der Kreis hakt ab, ein Haken reicht für alle. Unter <b>Erledigt</b> nimmst du ihn mit ↶ zurück, mit ✕ löschst du den Eintrag. Ein Tipp auf den Text öffnet das To-do zum Ändern oder Löschen. Mit <b>Kopieren</b> legst du daraus ein neues an und änderst nur, was anders sein soll. Ein <b>🔒 privates</b> To-do sehen die anderen nicht; nur wer die Datenbank verwaltet, könnte es dort technisch einsehen. Privat machen kann ein To-do nur, wer es angelegt hat.</p>
      <h3>Wiederkehrendes</h3>
      <p>Feste Termine, zum Beispiel „1. Dienstag im Monat“, oder ein Abstand nach dem Erledigen, zum Beispiel „3 Monate später“. Nach dem Abhaken steht der nächste Termin da. Liegengebliebenes stapelt sich nicht.</p>
      <h3>Wichtig und Später</h3>
      <p>Ein <b>★ wichtiges</b> To-do steht ab dem Fälligkeitstag (auf Wunsch früher) oben auf allen anderen Seiten, ohne Datum sofort. Tippe darauf, um es abzuhaken oder zu verschieben. <b>Verschieben</b> gibt ihm einen neuen Termin, bei nicht privaten To-dos für alle; eine Wiederholung behält ihren Rhythmus. <b>Bis 18 Uhr</b> und <b>Bis auf Weiteres</b> blenden den Hinweis aus, ohne den Termin zu ändern, bei nicht privaten To-dos ebenfalls für alle. Mit ✕ löschst du ein To-do, das du doch nicht brauchst. Die App schickt keine Benachrichtigungen aufs Handy.</p>`,
    'hilfe.text.muell': `
      <h3>Abhaken</h3>
      <p>Tippe auf den Kreis bei <b>Rausgestellt</b>, sobald die Tonne oder der Sack draußen ist. Das geht frühestens drei Tage vor der Leerung. Danach steht an der Stelle <b>Reingeholt</b>, abhakbar ab dem Tag der Leerung. Lohnt sich die Abholung nicht, wähle <b>Nicht nötig</b>. Versehentlich getippt? Mit dem kleinen Pfeil ↶ nimmst du den Haken nach einer Rückfrage zurück, auch den von anderen.</p>
      <h3>Restmüll-Zähler</h3>
      <p>Oben siehst du, wie oft die Restmülltonne in diesem Jahr draußen war. Grün: noch im Preis enthalten. Rot: kostet extra. Im Menü stellst du ein, wie viele Leerungen im Preis stecken, und kannst den Stand richtigstellen.</p>
      <h3>Hinweise</h3>
      <p>Ab dem Vortag steht beim Öffnen der App oben ein Hinweis, bis jemand „Rausgestellt“ oder „Nicht nötig“ angetippt hat. Etwas, das draußen steht und noch nicht reingeholt ist, bleibt stehen. Die App schickt keine Benachrichtigungen aufs Handy.</p>
      <h3>Termine</h3>
      <p>Die Termine importiert eine Person als CSV-Datei (im Menü), sie gelten dann für alle.</p>`,
    'hilfe.text.finanzen': `
      <h3>Neuer Eintrag</h3>
      <p>Tippe in der <b>Übersicht</b> auf das Plus und wähle <b>Ausgabe</b> oder <b>Einnahme</b>. Gib an, wer bezahlt hat und wer beteiligt ist.</p>
      <h3>Ändern und löschen</h3>
      <p>Du kannst nur deine eigenen Einträge ändern, solange der Monat offen ist. Gelöschtes landet im <b>Papierkorb</b> (im Menü) und lässt sich zurückholen.</p>
      <h3>Abrechnung</h3>
      <p>Hier siehst du den Stand und wer wem wie viel überweisen sollte. Die Überweisung selbst trägst du nicht ein. Wer gemeinsame Konten hat, rechnet untereinander nicht ab.</p>
      <h3>Monat abschließen</h3>
      <p>Das geht erst nach Monatsende. Die Einträge sind dann für alle gesperrt. Den offenen Betrag überweist ihr, oder du wählst <b>übertragen</b>: Dann zählt er ab dem 1. des nächsten Monats weiter. Im <b>Archiv</b> kannst du den Abschluss per E-Mail senden oder rückgängig machen.</p>
      <h3>Im Menü</h3>
      <p>Dort kannst du das <b>Gemeinschaftskonto</b> als Zahler anbieten (es wird nicht verrechnet), <b>Kategorien</b> pflegen und CSV-Dateien aus Flatastic importieren.</p>`,
    'hilfe.text.einkaufen': `
      <h3>Listen</h3>
      <p>Jede Liste hat oben einen Reiter, mit ＋ legst du eine neue an. „Einfach – ohne Vorgaben“ passt zum Beispiel für eine Mitbringliste. Eine private Liste wird bei den anderen nur ausgeblendet, sie ist nicht geschützt.</p>
      <h3>Eintragen und abhaken</h3>
      <ul>
        <li><b>„＋ Neuer Eintrag …“</b> steht am Ende jeder Gruppe oder Abteilung.</li>
        <li>Kreis antippen hakt ab. Gleich nochmal tippen nimmt es zurück, später findest du es unter „Zuletzt abgehakt“.</li>
        <li>Eintrag antippen, um ihn zu bearbeiten.</li>
      </ul>
      <h3>Gruppen, Rundgang oder A-Z</h3>
      <p><b>Gruppen</b> ist eure eigene Ordnung. Zieh an ⋮⋮, um Einträge frei zu verschieben, auch in eine andere Gruppe oder auf den Reiter einer anderen Liste. Die Reihenfolge der Gruppen änderst du über ⋯ an der Gruppe (Ganz nach oben, Höher, Tiefer); Einträge ohne Gruppe stehen immer ganz oben.</p>
      <p><b>Rundgang</b> sortiert nach Abteilungen in Ladenreihenfolge, darin von A bis Z. Deshalb verschiebst du hier nur zwischen Abteilungen: Tippe oder zieh am Ordner-Symbol mit den Pfeilen. Bei anderen Läden als dem Supermarkt heißt die Ansicht „Abteilungen“.</p>
      <p><b>A-Z</b> zeigt alle Einträge in einer einzigen Liste nach dem Alphabet; rechts stehen klein die Abteilung und darunter die Gruppe. Ein weiterer Tipp dreht die Reihenfolge um (<b>Z-A</b>).</p>
      <h3>Nach Notiz filtern</h3>
      <p>Steht dieselbe Notiz (z. B. „später“) mehr als einmal auf der Liste, erscheint sie oben als Knopf. Ein Tipp blendet diese Einträge aus („ohne später“), ein zweiter zeigt nur sie („nur später“), ein dritter wieder alles. Beim Wechsel der Liste und beim Neustart ist der Filter wieder aus.</p>
      <h3>Vor dem Einkauf</h3>
      <ul>
        <li>Steht <b>Tiefkühlware</b> auf der Liste, erinnert dich die App oben an die Kühlbox.</li>
        <li><b>„Vorher prüfen“</b> beim Anlegen (kleines Häkchen oben rechts über dem Eingabefeld, ein Tipp auf das „?“ daneben erklärt es) oder beim Bearbeiten ankreuzen, wenn du nicht weißt, ob noch genug da ist. Oben tippst du dann auf „Kaufen“ oder, wenn noch genug da ist, auf ✕. Die Markierung gilt nur für diesen einen Eintrag.</li>
      </ul>
      <h3>Notiz für eine Gruppe</h3>
      <p>Über <b>⋯</b> neben dem Gruppennamen. Im Rundgang steht sie bei jedem Produkt der Gruppe und ihrer Untergruppen.</p>
      <h3>Abteilungen und Läden</h3>
      <p>In der Abteilungsauswahl legst du oben eine neue an. Mit dem Stift benennst du um, dort findest du auch den Mülleimer zum Löschen. Bei Supermarkt-Listen wählst du im Rundgang den Laden und änderst mit ⇅ die Reihenfolge der Abteilungen.</p>
      <h3>Mehr</h3>
      <p>Unter <b>⋯</b> findest du zum Beispiel „Liste bearbeiten“, „Archiv“, „Liste einfügen (Text)“ und „Vorgaben bearbeiten“. Vorgaben sind die bekannten Produkte mit Abteilung und Menge. Vorgaben und Abteilungen erreichst du auch im Menü.</p>`,
  },
};
