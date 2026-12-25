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
    'hilfe.kopf.android': 'Android-App',
    'hilfe.text.allgemein': `
      <h3>Zurechtfinden</h3>
      <p>Unten wechselst du zwischen <b>Einkaufen</b>, <b>Finanzen</b>, <b>Müllkalender</b>, <b>To-do</b>, <b>Vorrat</b> und <b>Menü</b>. Das <b>?</b> oben erklärt die Seite, auf der du gerade bist. Die Zurück-Taste des Handys geht eine Seite zurück oder schließt ein Fenster.</p>
      <h3>Aktuell bleiben</h3>
      <p>Änderungen der anderen kommen von selbst an. Nach unten wischen lädt absichtlich nicht neu. Für eine neue Version schließt du die App ganz und öffnest sie wieder.</p>
      <h3>Haushalt</h3>
      <p>Im Menü unter <b>Bewohner</b> hat jede Person einen eigenen Kasten. Mit dem Stift änderst du die Angaben. Zum Einladen brauchst du die genaue Google-Adresse. Die App verschickt selbst nichts: Teile den Einladungstext, zum Beispiel per WhatsApp.</p>
      <h3>Sprache</h3>
      <p>Im Menü unter <b>Sprache</b> (Deutsch oder Englisch). Das gilt nur für dieses Gerät, jeder wählt selbst. Was ihr selbst eingetragen habt, bleibt, wie es ist.</p>
      <h3>Weitere Apps</h3>
      <p>Ganz unten im Menü führt „Weitere Apps“ zur Übersichtsseite mit allen unseren Apps.</p>
      <h3>Daten</h3>
      <p>„Sicherung speichern“ hebt eine Kopie von Finanzen und Haushalt auf. Einspielen und „Alle Daten löschen“ sind in der gemeinsamen Datenbank gesperrt. Einkaufslisten, Müllkalender, To-do-Liste und Vorrat sind bei beidem nicht dabei.</p>`,
    'hilfe.text.vorrat': `
      <h3>Soll und Bestand</h3>
      <p>Jeder Artikel hat eine Soll-Menge. Rechts in jeder Zeile stehen <b>−</b> und <b>+</b>: Mit − nimmst du eins aus dem Vorrat (es kommt zuerst das weg, was am frühesten abläuft; „Rückgängig“ steht kurz unten), mit + legst du etwas dazu. Ein Tipp auf den Namen öffnet den Artikel: oben steht, was da ist. Eine Zeile antippen ändert sie (Menge, Datum, Lagerort, Packungsgröße), <b>+ Dazulegen</b> legt Neues dazu, <b>Auf die Einkaufsliste</b> fragt, wie viel du brauchst (vorgeschlagen ist das Fehlende), und setzt es auf deine Einkaufsliste. Ware mit anderem Datum bekommt eine eigene Zeile. Mit dem Plus unten legst du neue Artikel an. Das Feld ganz oben sucht auf der Liste nach dem Namen und filtert alle drei Ansichten.</p>
      <p><b>Auf der Einkaufsliste als:</b> Unter „Name, Soll … ändern“ verknüpfst du den Artikel mit einer Vorgabe der Einkaufsliste, zum Beispiel „Tomaten“ im Vorrat mit „Dosentomaten“. Dann setzt „Auf die Einkaufsliste“ diesen Namen ein, und beim Einkaufen wird nur er diesem Artikel zugeordnet. Leer gelassen gilt der gleiche Name.</p>
      <h3>Nach Ablaufjahr filtern</h3>
      <p>Unter dem Suchfeld stehen die Jahre, in denen etwas abläuft. Ein Tipp auf ein Jahr zeigt nur diese Artikel, das früheste Datum zuerst (nur „2027“ zählt als Ende 2027). Angezeigt wird das Datum aus diesem Jahr. Nochmal tippen zeigt wieder alles.</p>
      <h3>Erfassen und Inventur</h3>
      <p>Über der Liste steht <b>„Der Reihe nach durchgehen“</b>: Die App zeigt dir einen Artikel nach dem anderen. Noch leere Artikel haben die Felder gleich offen, bei vorhandenem Bestand tippst du auf <b>„Stimmt, weiter“</b> oder korrigierst. Wer nur die Artikel mit Lücken durchgehen will, wählt vorher „Fehlt“.</p>
      <h3>Packungsgrößen</h3>
      <p>Gibt es denselben Artikel in verschiedenen Größen (Nudeln zu 500 g und zu 1 kg), tippst du im Artikel auf <b>„Packungsgrößen festlegen“</b> und trägst die <b>übliche Packung</b> ein (z. B. 500 g). Beim Dazulegen steht dann das Feld <b>Packungsgröße</b>: Tippst du dort „1 kg“, zählt diese Packung doppelt, und die Zeile heißt „1 Pack à 1 kg“.</p>
      <h3>Haltbarkeit eintippen</h3>
      <p><b>12-27</b> heißt Dezember 2027 (das Feld macht daraus „12-2027“), <b>2027</b> allein heißt Ende 2027, <b>15.03.2027</b> ist ein genauer Tag. Ohne Datum lässt du das Feld leer, der Knopf heißt dann „Ohne Datum dazulegen“.</p>
      <h3>Fehlt und Bald</h3>
      <p><b>Fehlt</b> zeigt, was unter der Soll-Menge liegt. <b>Bald</b> zeigt, was in den nächsten zwei Monaten abläuft oder schon über dem Datum ist. Das Mindesthaltbarkeitsdatum heißt nicht „verdorben“: erst prüfen, dann wegwerfen. <b>1 verbraucht</b> nimmt in der Bald-Liste ein Stück heraus.</p>
      <h3>Im Menü</h3>
      <p>Sobald ein Lagerort benutzt wird, kannst du ihn dort für alle Einträge auf einmal umbenennen.</p>`,
    'hilfe.text.android': `
      <h3>CAVEplanner als App für Android</h3>
      <p>Die Android-App zeigt dieselben Daten wie die Webseite. Zusätzlich <b>benachrichtigt</b> sie dich: am Abend vor der Leerung „Tonnen rausstellen“, am Abholtag „Tonnen reinholen“ und morgens an wichtige To-dos.</p>
      <h3>Installieren</h3>
      <p><b>1.</b> Tippe auf den Link unten. Die Datei <b>CAVEplanner.apk</b> landet in „Downloads“.</p>
      <a class="linkknopf" href="https://github.com/dieterstolpmann/caveplanner/releases/latest/download/CAVEplanner.apk" rel="noopener">CAVEplanner-App herunterladen</a>
      <p><b>2.</b> Öffne die Datei. Android fragt, ob dein Browser Apps installieren darf: erlaube das für diesen Schritt. Dass die App nicht aus dem Play Store kommt, ist der Grund für die Warnung.</p>
      <p><b>3.</b> Tippe auf „Installieren“, öffne die App und melde dich mit deinem Google-Konto an. Danach schaltest du im <b>Menü unter Benachrichtigungen</b> die Meldungen ein.</p>
      <h3>Gut zu wissen</h3>
      <p>Die App lädt immer die aktuelle Seite, neue Versionen kommen also von selbst. Nur wenn die Android-Hülle selbst etwas Neues kann, lädst du die Datei oben noch einmal herunter und installierst sie über die alte. Die Web-App auf dem Startbildschirm kannst du danach löschen oder behalten.</p>
      <p>Wird dein Handy von einer Firma oder Schule verwaltet, kann Android die Installation sperren. Dann bleibt es bei der Web-App.</p>`,
    'hilfe.text.androidApp': `
      <h3>Du nutzt die Android-App</h3>
      <p>Benachrichtigungen schaltest du im <b>Menü unter 🔔 Benachrichtigungen</b> ein und stellst dort die Uhrzeiten ein. „Test-Meldung“ zeigt, wie sie aussehen.</p>
      <p>Die Seite aktualisiert sich selbst. Eine neue Android-Hülle (neue Funktionen von Android) holst du hier und installierst sie über die alte. Die App sagt von selbst Bescheid, wenn es eine gibt (oben ein Hinweis, höchstens einmal am Tag geprüft). Die Nummer der Hülle steht ganz unten neben der Version der Seite.</p>
      <a class="linkknopf" href="https://github.com/dieterstolpmann/caveplanner/releases/latest/download/CAVEplanner.apk" rel="noopener">CAVEplanner-App herunterladen</a>`,
    'hilfe.text.eigen': `
      <h3>Mit eigenem Konto einrichten</h3>
      <p>Für einen anderen Haushalt braucht es eine eigene Kopie der App (GitHub-Konto) und eine eigene Datenbank (Google-Konto, Firebase). Die Anleitung führt Schritt für Schritt hindurch.</p>
      <button type="button" class="linkknopf" data-anleitung>Anleitung öffnen</button>
      <h3>Neue Versionen holen</h3>
      <p>In deiner Kopie auf GitHub <b>Sync fork</b> → <b>Update branch</b> antippen. Nie „Discard commits“ wählen: Deine Verbindungsdaten in <b>js/firebase-config.js</b> müssen erhalten bleiben.</p>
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
      <p>Tippe auf den Kreis bei <b>Rausgestellt</b>, sobald die Tonne oder der Sack draußen ist. Das geht frühestens drei Tage vor der Leerung. Danach steht an der Stelle <b>Reingeholt</b>, abhakbar ab dem Tag der Leerung. Ist beides abgehakt, bleibt der Eintrag noch bis zum Ende des nächsten Tages stehen; mit <b>Nicht nötig</b> bis zum Ende des Tages nach dem Termin. Lohnt sich die Abholung nicht, wähle <b>Nicht nötig</b>. Versehentlich getippt? Mit dem kleinen Pfeil ↶ nimmst du den Haken nach einer Rückfrage zurück, auch den von anderen.</p>
      <h3>Restmüll-Zähler</h3>
      <p>Oben siehst du, wie oft die Restmülltonne in diesem Jahr draußen war. Grün: noch im Preis enthalten. Rot: kostet extra. Im Menü stellst du ein, wie viele Leerungen im Preis stecken, und kannst den Stand richtigstellen.</p>
      <h3>Hinweise</h3>
      <p>Ab dem Vortag steht beim Öffnen der App oben ein Hinweis, bis jemand „Rausgestellt“ oder „Nicht nötig“ angetippt hat. Etwas, das draußen steht und noch nicht reingeholt ist, bleibt stehen. Die App schickt keine Benachrichtigungen aufs Handy.</p>
      <h3>Termine</h3>
      <p>Die Termine importiert eine Person als CSV-Datei (im Menü), sie gelten dann für alle. Aufbau: eine Spalte je Sorte mit der Sorte als Überschrift, Trennzeichen Semikolon, Datum als TT.MM.JJJJ.</p>`,
    'hilfe.text.finanzen': `
      <h3>Neuer Eintrag</h3>
      <p>Tippe in der <b>Übersicht</b> auf das Plus und wähle <b>Ausgabe</b> oder <b>Einnahme</b>. Gib an, wer bezahlt hat und wer beteiligt ist. Als Zahler wählst du dich selbst (oder das Gemeinschaftskonto, falls eingeschaltet).</p>
      <h3>Ändern und löschen</h3>
      <p>Du kannst nur deine eigenen Einträge ändern, solange der Monat offen ist. Gelöschtes landet im <b>Papierkorb</b> (im Menü) und lässt sich zurückholen.</p>
      <h3>Abrechnung</h3>
      <p>Hier siehst du den Stand und wer wem wie viel überweisen sollte. Die Überweisung selbst trägst du nicht ein. Wer gemeinsame Konten hat, rechnet untereinander nicht ab.</p>
      <h3>Monat abschließen</h3>
      <p>Das geht erst nach Monatsende. Die Einträge sind dann für alle gesperrt. Den offenen Betrag überweist ihr, oder du wählst <b>übertragen</b>: Dann zählt er ab dem 1. des nächsten Monats weiter. Im <b>Archiv</b> kannst du den Abschluss per E-Mail senden oder rückgängig machen.</p>
      <h3>Im Menü</h3>
      <p>Dort wählst du die <b>Währung</b> des Haushalts (nur das Zeichen ändert sich, nichts wird umgerechnet). Außerdem kannst du das <b>Gemeinschaftskonto</b> als Zahler anbieten (es wird nicht verrechnet), <b>Kategorien</b> pflegen und CSV-Dateien aus Flatastic importieren.</p>`,
    'hilfe.text.einkaufen': `
      <h3>Listen</h3>
      <p>Jede Liste hat oben einen Reiter, mit ＋ legst du eine neue an. „Einfach – ohne Vorgaben“ passt zum Beispiel für eine Mitbringliste. Eine private Liste wird bei den anderen nur ausgeblendet, sie ist nicht geschützt.</p>
      <h3>Eintragen und abhaken</h3>
      <ul>
        <li><b>„＋ Neuer Eintrag …“</b> steht oben in jeder Gruppe oder Abteilung. Was du dort einträgst, erscheint in der Gruppenansicht auch oben. Im Menü unter „Einkaufen“ wählst du je Gerät: oben, unten und/oder ein <b>Eingabefeld ganz oben</b> (dort die Gruppe antippen; das Feld sucht beim Tippen gleich mit).</li>
        <li>Das kleine <b>＋</b> neben dem Namensfeld öffnet einen Dialog mit allen Eigenschaften des Artikels (Name, Abteilung, weitere Abteilungen, weitere Namen, Menge). So legst du einen neuen Artikel an oder ergänzt bei einem bekannten eine Abteilung. Mit „Speichern &amp; hinzufügen“ steht er gleich auf der Liste.</li>
        <li>Die Menge kannst du gleich mitschreiben, zum Beispiel „2 Käse“, „Hack 500 g“ oder „1 Kiste Bier“.</li>
        <li>Kreis antippen hakt ab. Gleich nochmal tippen nimmt es zurück, später findest du es unter „Zuletzt abgehakt“.</li>
        <li>Eintrag antippen, um ihn zu bearbeiten.</li>
        <li><b>📦 Noch im Vorrat:</b> Trägst du etwas ein, das unter „Vorrat“ noch da ist (auch über „Zuletzt abgehakt“), sagt dir die App Menge und Haltbarkeit. So verbrauchst du zuerst das Alte.</li>
        <li><b>📦 In den Vorrat rotieren:</b> Hakst du etwas ab, das ein Artikel im Vorrat ist (gleicher Name oder dort unter „Auf der Einkaufsliste als“ verknüpft), steht es ganz oben in diesem Abschnitt (zum Aufklappen antippen). <b>✓ Rotiert</b> fragt nach Menge und Haltbarkeit, legt das Neue in den Vorrat und nimmt Altes heraus, soweit es über das Soll hinausgeht. „Nur abhaken“ lässt den Vorrat, wie er ist. <b>↺ Auf Liste</b> setzt den Eintrag zurück auf die Einkaufsliste. Versehentlich abgehakt? Bis zum nächsten Start der App steht der Eintrag aufgeklappt noch durchgestrichen da, mit „↺ Rückgängig“.</li>
      </ul>
      <h3>Gruppen, Rundgang oder A-Z</h3>
      <p><b>Gruppen</b> ist eure eigene Ordnung. Zieh an ⋮⋮, um Einträge frei zu verschieben, auch in eine andere Gruppe oder auf den Reiter einer anderen Liste. Ganze Gruppen verschiebst du am ⋮⋮ neben dem Gruppennamen oder über ⋯ (Ganz nach oben, Höher, Tiefer); Einträge ohne Gruppe stehen immer vor allen Gruppen.</p>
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
      <p>Unter <b>⋯</b> findest du zum Beispiel „Liste bearbeiten“, „Archiv“, „Liste einfügen (Text)“ und „Vorgaben bearbeiten“. Vorgaben sind die bekannten Produkte mit Abteilung und Menge. Unter „Auch bekannt als“ gibst du ihnen weitere Namen: Tippst du „Garnelen“, kommt dann „Shrimps“ auf die Liste. Wählst du für ein Produkt eine andere Abteilung, zieht es um; mit dem Häkchen „Gibt es auch weiterhin in der bisherigen Abteilung“ bleibt es in beiden. Vorgaben und Abteilungen erreichst du auch im Menü. Die Liste funktioniert auch ohne Netz und gleicht sich später ab.</p>`,
  },
  en: {
    'hilfe.titel': 'Help',
    'hilfe.kopf.allgemein': 'General',
    'hilfe.kopf.finanzen': 'Finances',
    'hilfe.kopf.einkaufen': 'Shopping',
    'hilfe.kopf.muell': 'Waste calendar',
    'hilfe.kopf.todo': 'To-do',
    'hilfe.kopf.vorrat': 'Pantry',
    'hilfe.kopf.eigen': 'Your own household & updates',
    'hilfe.kopf.android': 'Android app',
    'hilfe.text.allgemein': `
      <h3>Finding your way</h3>
      <p>At the bottom you switch between <b>Shopping</b>, <b>Money</b>, <b>Waste</b>, <b>To-do</b>, <b>Pantry</b> and <b>Menu</b>. The <b>?</b> at the top explains the page you are on. The back button of your phone goes one page back or closes a window.</p>
      <h3>Staying up to date</h3>
      <p>Changes by others arrive by themselves. Pulling down does not reload, on purpose. For a new version, close the app completely and open it again.</p>
      <h3>Household</h3>
      <p>In the menu under <b>residents</b> every person has their own box. Use the pencil to change the details. To invite someone you need the exact Google address. The app sends nothing itself: share the invitation text, for example by WhatsApp.</p>
      <h3>Language</h3>
      <p>In the menu under <b>Language</b>. It applies to this device only; everyone chooses their own. Entries you have typed stay as they are.</p>
      <h3>More apps</h3>
      <p>At the bottom of the menu, “More apps” leads to the overview page with all our apps.</p>
      <h3>Data</h3>
      <p>“Save a backup” keeps a copy of finances and household. Restoring and “Delete all data” are locked in the shared database. Shopping lists, waste calendar, to-do list and pantry are part of neither.</p>`,
    'hilfe.text.finanzen': `
      <h3>New entry</h3>
      <p>In the <b>Overview</b> tap the plus and choose <b>Expense</b> or <b>Income</b>. State who paid and who shares it. As payer you can choose yourself (or the joint account, if switched on). Comma and point both work.</p>
      <h3>Changing and deleting</h3>
      <p>You can only change your own entries, as long as the month is open. Deleted entries go to the <b>recycle bin</b> (in the menu) and can be restored.</p>
      <h3>Settling up</h3>
      <p>Here you see the balance and who should transfer how much to whom. You do not enter the transfer itself. People who share accounts do not settle with each other.</p>
      <h3>Closing a month</h3>
      <p>This only works after the month has ended. The entries are then locked for everyone. Either you transfer the open amount, or you choose <b>carry over</b>: it then counts from the 1st of the next month. In the <b>Archive</b> you can send the closing by email or undo it.</p>
      <h3>In the menu</h3>
      <p>There you choose the household’s <b>currency</b> (only the symbol changes, nothing is converted). You can also offer the <b>joint account</b> as payer (it is not settled), maintain <b>categories</b> and import CSV files from Flatastic.</p>`,
    'hilfe.text.einkaufen': `
      <h3>Lists</h3>
      <p>Each list has a tab at the top; ＋ creates a new one. “Simple – no presets” suits a bring-along list, for example. A private list is only hidden from the others, not protected.</p>
      <h3>Adding and ticking off</h3>
      <ul>
        <li><b>“＋ New entry …”</b> is at the top of every group or department. What you add there also appears at the top in the group view. In the menu under “Shopping” you choose per device: top, bottom and/or an <b>input field at the very top</b> (tap the group there; the field also searches while you type).</li>
        <li>The small <b>＋</b> next to the name field opens a dialog with all properties of the product (name, department, more departments, other names, quantity). Use it to create a new product or to add a department to a known one. “Save &amp; add” puts it on the list right away.</li>
        <li>You can type the quantity along with the name, such as “2 cheese” or “mince 500 g”. You can also write “2 bags of rice” or “a dozen eggs”. Quantities are recognised in the language of the app.</li>
        <li>Tap the circle to tick off. Tap again right away to take it back; later you find it under “Recently ticked off”.</li>
        <li>Tap an entry to edit it.</li>
        <li><b>📦 Still in your pantry:</b> if you add something you still have under “Pantry” (also from “Recently ticked off”), the app tells you the quantity and best-before date, so you use the old stock first.</li>
        <li><b>📦 Rotate into the pantry:</b> when you tick off something that is an item in “Pantry” (same name, or linked there under “On the shopping list as”), it appears in this section at the very top (tap to open). <b>✓ Rotated</b> asks for quantity and best-before date, puts the new one into the pantry and takes old ones out as far as you are above the target. “Just tick off” leaves the pantry unchanged. <b>↺ To list</b> puts the entry back on the shopping list. Ticked off by mistake? Until you restart the app, the opened section still shows it crossed out, with “↺ Undo”.</li>
      </ul>
      <h3>Groups, store tour or A-Z</h3>
      <p><b>Groups</b> is your own order. Drag at ⋮⋮ to move entries freely, also into another group or onto the tab of another list. Move whole groups at the ⋮⋮ next to the group name, or with ⋯ (To the top, Up, Down); entries without a group always come before all groups.</p>
      <p><b>Store tour</b> sorts by departments in the order of the store, and A to Z within them. So here you only move between departments: tap or drag the folder icon with the arrows. For shops other than a supermarket the view is called “Departments”.</p>
      <p><b>A-Z</b> shows all entries in one alphabetical list; on the right, in small print, the department and below it the group. Tap again to reverse the order (<b>Z-A</b>).</p>
      <h3>Filtering by note</h3>
      <p>If the same note (e.g. “later”) is on the list more than once, it appears at the top as a button. One tap hides these entries (“without later”), a second shows only them (“only later”), a third shows everything again. The filter is off again when you switch lists or restart.</p>
      <h3>Before you go shopping</h3>
      <ul>
        <li>If there is <b>frozen food</b> on the list, the app reminds you of the cool box at the top.</li>
        <li><b>“Check first”</b>: tick it when adding (small box at the top right above the input field; the “?” next to it explains it) or when editing, if you are not sure whether there is still enough. At the top you then tap “Buy” or, if there is enough, ✕. The mark applies to this one entry only.</li>
      </ul>
      <h3>Note for a group</h3>
      <p>Via <b>⋯</b> next to the group name. In the store tour it is shown with every product of the group and its subgroups.</p>
      <h3>Departments and stores</h3>
      <p>In the department selection you create a new one at the top. With the pencil you rename, and there you also find the bin to delete. For supermarket lists you choose the store in the tour and change the order of departments with ⇅.</p>
      <h3>More</h3>
      <p>Under <b>⋯</b> you find, for example, “Edit list”, “Archive”, “Paste a list (text)” and “Edit presets”. Presets are the known products with department and quantity. Under “Also known as” you give them further names: type “prawns” and “Shrimps” goes on the list. If you choose another department for a product, it moves there; tick “Still available in the previous department too” to keep both. Presets and departments are also reachable in the menu. The list works without a network and catches up later.</p>`,
    'hilfe.text.muell': `
      <h3>Ticking off</h3>
      <p>Tap the circle at <b>Put out</b> as soon as the bin or bag is outside. This works at the earliest three days before collection. After that the spot shows <b>Brought in</b>, which can be ticked from the collection day. Once both are ticked, the entry stays until the end of the following day; with <b>Not needed</b> until the end of the day after the collection date. If a collection is not worth it, choose <b>Not needed</b>. Tapped by mistake? The small arrow ↶ takes the tick back after a question, also other people’s.</p>
      <h3>General waste counter</h3>
      <p>At the top you see how often the general waste bin was out this year. Green: still included in the fee. Red: costs extra. In the menu you set how many collections are included and can correct the count.</p>
      <h3>Reminders</h3>
      <p>From the day before, a note appears at the top when you open the app, until someone taps “Put out” or “Not needed”. Anything still outside and not brought in stays visible. The app sends no notifications to your phone.</p>
      <h3>Dates</h3>
      <p>One person imports the dates as a CSV file (in the menu); they then apply to everyone. Format: one column per type, the type as heading, semicolons as separators, dates as DD.MM.YYYY or DD/MM/YYYY.</p>`,
    'hilfe.text.todo': `
      <h3>Adding</h3>
      <p>Tap the plus, write down what needs doing, and save. Everything else is optional: <b>Due</b>, <b>Who</b> (nobody selected: anyone) and <b>Repeat</b>.</p>
      <h3>Ticking off and changing</h3>
      <p>The circle ticks off; one tick is enough for everyone. Under <b>Done</b> you take it back with ↶, and ✕ deletes the entry. Tap the text to change or delete the to-do. With <b>Copy</b> you create a new one from it and only change what should differ. A <b>🔒 private</b> to-do is invisible to the others; only whoever manages the database could technically see it there. Only the person who created a to-do can make it private.</p>
      <h3>Repeating</h3>
      <p>Fixed dates, such as “1st Tuesday of the month”, or an interval after completion, such as “3 months later”. After ticking off, the next date appears. Missed ones do not pile up.</p>
      <h3>Important and later</h3>
      <p>A <b>★ important</b> to-do is shown at the top of all other pages from its due date (earlier if you wish), without a date immediately. Tap it to tick it off or postpone it. <b>Postpone</b> gives it a new date, for everyone unless private; a repetition keeps its rhythm. <b>Until 6 pm</b> and <b>Until further notice</b> hide the reminder without changing the date, also for everyone unless private. With ✕ you delete a to-do you do not need after all. The app sends no notifications to your phone.</p>`,
    'hilfe.text.vorrat': `
      <h3>Target and stock</h3>
      <p>Every item has a target quantity. On the right of each line are <b>−</b> and <b>+</b>: − takes one out of the pantry (what expires first goes first; “Undo” appears briefly at the bottom), + adds something. Tapping the name opens the item: at the top you see what is there. Tap a line to change it (quantity, date, storage place, pack size), <b>+ Add stock</b> adds new goods, <b>Add to shopping list</b> asks how much you need (the missing amount is suggested) and puts it on your shopping list. Goods with a different date get their own line. The plus at the bottom creates new items. The field at the very top searches by name and filters all three views.</p>
      <p><b>On the shopping list as:</b> under “Change name, target quantity …” you link the item to a preset of the shopping list, for example “Tomatoes” in the pantry to “Tinned tomatoes”. “Add to shopping list” then uses that name, and while shopping only that name belongs to this item. Left empty, the same name counts.</p>
      <h3>Filtering by year of expiry</h3>
      <p>Below the search field are the years in which something expires. Tapping a year shows only those items, earliest date first (just “2027” counts as the end of 2027). Tap again to show everything.</p>
      <h3>Recording and stocktaking</h3>
      <p>Above the list is <b>“Go through one by one”</b>: the app shows you one item after another. Empty items have the fields open right away; for existing stock you tap <b>“Correct, next”</b> or fix it. To go through only items with gaps, choose “Missing” first.</p>
      <h3>Pack sizes</h3>
      <p>If the same item comes in different sizes (pasta at 500 g and 1 kg), tap <b>“Set pack sizes”</b> in the item and enter the <b>usual pack</b> (e.g. 500 g). When adding, the field <b>Pack size</b> then appears: if you type “1 kg” there, that pack counts double.</p>
      <h3>Typing the best-before date</h3>
      <p><b>12-27</b> means December 2027, <b>2027</b> alone means the end of 2027, <b>15.03.2027</b> is an exact day. Without a date leave the field empty; the button then says “Add without a date”.</p>
      <h3>Missing and soon</h3>
      <p><b>Missing</b> shows what is below the target. <b>Soon</b> shows what expires within the next two months or is already past its date. A best-before date does not mean “gone off”: check first, then throw away. <b>1 used up</b> removes one piece in the “Soon” list.</p>
      <h3>In the menu</h3>
      <p>Once a storage place is in use, you can rename it there for all entries at once.</p>`,
    'hilfe.text.android': `
      <h3>CAVEplanner as an app for Android</h3>
      <p>The Android app shows the same data as the website. In addition it <b>notifies</b> you: the evening before collection “put the bins out”, on collection day “bring the bins in”, and important to-dos in the morning.</p>
      <h3>Installing</h3>
      <p><b>1.</b> Tap the link below. The file <b>CAVEplanner.apk</b> ends up in “Downloads”.</p>
      <a class="linkknopf" href="https://github.com/dieterstolpmann/caveplanner/releases/latest/download/CAVEplanner.apk" rel="noopener">Download the CAVEplanner app</a>
      <p><b>2.</b> Open the file. Android asks whether your browser may install apps: allow it for this step. The warning appears because the app does not come from the Play Store.</p>
      <p><b>3.</b> Tap “Install”, open the app and sign in with your Google account. Then turn the notifications on in the <b>menu under Notifications</b>.</p>
      <h3>Good to know</h3>
      <p>The app always loads the current page, so new versions arrive by themselves. Only when the Android shell itself gains something new, download the file above again and install it over the old one. You can delete or keep the web app on your home screen.</p>
      <p>If your phone is managed by a company or school, Android may block the installation. Then stay with the web app.</p>`,
    'hilfe.text.androidApp': `
      <h3>You are using the Android app</h3>
      <p>Turn notifications on in the <b>menu under 🔔 Notifications</b> and set the times there. “Test notification” shows what they look like.</p>
      <p>The page updates itself. A new Android shell (new Android features) you get here and install over the old one. The app tells you by itself when there is one (a notice at the top, checked at most once a day). The number of the shell is shown at the very bottom next to the version of the page.</p>
      <a class="linkknopf" href="https://github.com/dieterstolpmann/caveplanner/releases/latest/download/CAVEplanner.apk" rel="noopener">Download the CAVEplanner app</a>`,
    'hilfe.text.eigen': `
      <h3>Setting up with your own account</h3>
      <p>Another household needs its own copy of the app (GitHub account) and its own database (Google account, Firebase). The guide takes you through it step by step.</p>
      <button type="button" class="linkknopf" data-anleitung>Open the guide</button>
      <h3>Getting new versions</h3>
      <p>In your copy on GitHub tap <b>Sync fork</b> → <b>Update branch</b>. Never choose “Discard commits”: your connection details in <b>js/firebase-config.js</b> must be kept.</p>
      <h3>Updating the database</h3>
      <p>If the rules have changed (most recently for the <b>Pantry</b>), repeat step 9 of the guide: enter your address, copy the rules, replace everything in Firebase under <b>Firestore → Rules</b> and tap <b>Publish</b>. Otherwise the app reports an error for the new area.</p>`,
  },
};
