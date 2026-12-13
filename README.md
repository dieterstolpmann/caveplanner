# CavePlanner – „Unsere Höhle im Griff“

> **⚠️ Mockup:** Das ist noch keine funktionierende App, sondern ein Prototyp zum Ausprobieren.
> Alle Daten bleiben nur auf dem jeweiligen Gerät (Browser-Speicher); es gibt noch keine Datenbank und keine Anmeldung.

CavePlanner soll eine kleine Haushalts-App für Wohngemeinschaften und Familien werden:
gemeinsame Ein- und Ausgaben aufteilen und abrechnen, später auch Einkaufsliste, Müllkalender und Pinnwand.
Sie läuft als Web-App (PWA) im Browser und lässt sich auf dem Handy zum Startbildschirm hinzufügen.

**Ausprobieren:** https://dieterstolpmann.github.io/caveplanner/

## Was der Mockup schon kann

- Ein- und Ausgaben erfassen und auf frei wählbare Personen zu gleichen Anteilen aufteilen (Einnahmen zählen wie negative Ausgaben)
- Stand je Person (oder je Gruppe mit gemeinsamen Konten) und Ausgleichsvorschlag mit möglichst wenigen Überweisungen
- Monatsabschluss (nur ganze, bereits beendete Monate; einzeln rückgängig machbar) samt Abschlusstext per E-Mail
- Nur eigene Einträge bearbeiten und löschen, solange der Monat nicht abgeschlossen ist
- Kategorien (freiwillig), CSV-Import (Flatastic-Export), Sicherung als Datei
- Deutsch, mit vorbereitetem Gerüst für weitere Sprachen
- Einkaufen, Müllkalender und Pinnwand sind noch Platzhalter

## Technik

Reines HTML, CSS und JavaScript (ES-Module), kein Build-Schritt, keine Abhängigkeiten.
Beträge werden in ganzen Cent gerechnet, Rest-Cent werden reihum verteilt.
Die Daten liegen in `localStorage`; die Ablage ist in `js/speicher.js` gekapselt und soll später gegen Firebase (Firestore) getauscht werden.

Lokal starten: Ordner mit einem beliebigen Webserver ausliefern (zum Beispiel `npx serve` oder `python -m http.server`) und `index.html` im Browser öffnen.

## Hinweise

- **Keine Beratung:** Die Rechnung ist ein Hilfsmittel ohne Gewähr.
- **Symbol:** Das App-Symbol wurde mit einer KI (Gemini) erzeugt.
- **Symbole in der Navigation:** im Stil der [Feather Icons](https://feathericons.com) (MIT-Lizenz), siehe `THIRD-PARTY-NOTICES.txt`.
- **Lizenz:** noch nicht festgelegt; bis dahin gilt: alle Rechte vorbehalten.
