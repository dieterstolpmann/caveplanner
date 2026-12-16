# CAVEplanner – „Unsere Höhle im Griff“

> **⚠️ Entwicklungsversion:** Die App wird noch gebaut, einzelnes kann sich ändern.
> Die Daten liegen in einer gemeinsamen Datenbank (Firebase, Google-Anmeldung); wer nicht eingeladen ist, kommt nicht hinein.

CAVEplanner soll eine kleine Haushalts-App für Wohngemeinschaften und Familien werden:
gemeinsame Ein- und Ausgaben aufteilen und abrechnen, dazu Einkaufslisten und ein Müllkalender, später auch eine Pinnwand.
Sie läuft als Web-App (PWA) im Browser und lässt sich auf dem Handy zum Startbildschirm hinzufügen.

**Ausprobieren:** https://dieterstolpmann.github.io/caveplanner/

## Für den eigenen Haushalt einrichten

Die App braucht für jeden Haushalt eine eigene (kostenlose) Datenbank. Die Schritt-für-Schritt-Anleitung, ohne Programmierkenntnisse:
**https://dieterstolpmann.github.io/caveplanner/?einrichten=an**
Die Sicherheitsregeln dafür stehen in [`firestore.rules`](firestore.rules).

## Was die App schon kann

- Ein- und Ausgaben erfassen und auf frei wählbare Personen zu gleichen Anteilen aufteilen (Einnahmen zählen wie negative Ausgaben)
- Stand je Person (oder je Gruppe mit gemeinsamen Konten) und Ausgleichsvorschlag mit möglichst wenigen Überweisungen
- Monatsabschluss (nur ganze, bereits beendete Monate; einzeln rückgängig machbar) samt Abschlusstext per E-Mail
- Nur eigene Einträge bearbeiten und löschen, solange der Monat nicht abgeschlossen ist
- Kategorien (freiwillig), CSV-Import (Flatastic-Export), Sicherung als Datei
- Deutsch, mit vorbereitetem Gerüst für weitere Sprachen
- Einkaufslisten: mehrere Listen, Gruppen in Gruppen, Rundgang je Laden, wachsende Vorgabenliste, auch ohne Netz benutzbar und sofort bei allen sichtbar (private Listen werden bei den anderen ausgeblendet)
- Eigene Abteilungsliste (anlegen, umbenennen, löschen mit Rückfrage)
- Menü nach Teilbereichen gegliedert, mit einem Haushalts-Block und kurzer Hilfe
- Müllkalender: Termine aus der CSV-Datei des Abfallbetriebs importieren, Haken „rausgestellt“, „reingeholt“ und „nicht nötig“ mit Namen, Hinweis beim Öffnen ab dem Vortag, eigener Testmodus
- Die Pinnwand ist noch ein Platzhalter

## Technik

Reines HTML, CSS und JavaScript (ES-Module), kein Build-Schritt, keine Abhängigkeiten.
Beträge werden in ganzen Cent gerechnet, Rest-Cent werden reihum verteilt.
Die Ablage ist in `js/speicher.js` gekapselt: gemeinsame Datenbank (Firestore, `speicher-cloud.js`, Einkaufslisten in `einkauf-cloud.js`) oder nur dieses Gerät (`speicher-lokal.js`, mit `?modus=lokal` in der Adresse).

Lokal starten: Ordner mit einem beliebigen Webserver ausliefern (zum Beispiel `npx serve` oder `python -m http.server`) und `index.html` im Browser öffnen.

## Hinweise

- **Keine Beratung:** Die Rechnung ist ein Hilfsmittel ohne Gewähr.
- **Symbol:** Das App-Symbol wurde mit einer KI (Gemini) erzeugt.
- **Symbole:** aus bzw. im Stil der [Feather Icons](https://feathericons.com) (MIT), der Geldschein nach [Lucide](https://lucide.dev) (ISC), siehe `THIRD-PARTY-NOTICES.txt`.
- **Quellen, Lizenzen, Datenschutz:** in der App unter Menü → „Über die App“.
- **Lizenz:** [MIT](LICENSE).
