# CAVEplanner – „Unsere Höhle im Griff“ / “Our cave under control”

**Deutsch** · [English](#english)

> Die Daten liegen in einer gemeinsamen Datenbank (Firebase, Google-Anmeldung); wer nicht eingeladen ist, kommt nicht hinein.

CAVEplanner ist eine kleine Haushalts-App für Wohngemeinschaften, Paare und Familien:
Einkaufslisten, gemeinsame Ausgaben, Müllkalender, To-do-Liste und Notvorrat.
Sie läuft als Web-App (PWA) im Browser und lässt sich auf dem Handy zum Startbildschirm hinzufügen. Oberfläche auf **Deutsch und Englisch**.

**Ausprobieren:** https://dieterstolpmann.github.io/caveplanner/ (ohne Anmeldung: „Nur lokal ausprobieren“)

## Für den eigenen Haushalt einrichten

Die App braucht für jeden Haushalt eine eigene (kostenlose) Datenbank. Die Schritt-für-Schritt-Anleitung, ohne Programmierkenntnisse:
**https://dieterstolpmann.github.io/caveplanner/?einrichten=an**

Kurz gesagt:

1. Dieses Repository **forken** und in der Kopie GitHub Pages einschalten.
2. Bei [Firebase](https://console.firebase.google.com) ein Projekt anlegen (Tarif „Spark“, kostenlos) und eine Web-App anmelden.
3. Die eigenen Werte in [`js/firebase-config.js`](js/firebase-config.js) eintragen.
4. Google-Anmeldung einschalten und die eigene Adresse `NAME.github.io` erlauben.
5. Eine Firestore-Datenbank im **Production mode** anlegen und die Regeln aus [`firestore.rules`](firestore.rules) veröffentlichen (mit der eigenen Google-Adresse; die Anleitung setzt sie beim Kopieren ein).

Tabellen oder Felder werden nicht von Hand angelegt, das macht die App beim ersten Start.

## Was die App kann

- **Einkaufen:** mehrere Listen, Gruppen in Gruppen, Rundgang je Laden, A-Z-Ansicht, wachsende Vorgabenliste, ohne Netz benutzbar und sofort bei allen sichtbar
- **Finanzen:** Ein- und Ausgaben auf frei wählbare Personen aufteilen, Stand und Ausgleichsvorschlag, Monatsabschluss (rückgängig machbar), CSV-Import (Flatastic)
- **Müllkalender:** Termine aus der CSV-Datei des Abfallbetriebs, Haken „rausgestellt“ / „reingeholt“, Restmüll-Zähler
- **To-do:** Fälligkeit, Zuständige, Wiederholungen, wichtig, privat
- **Vorrat:** Soll und Bestand, Haltbarkeit, „Fehlt“ und „Bald“, Fehlendes auf die Einkaufsliste
- Hilfe zu jeder Seite (**?** oben), Sicherung als Datei, im Menü unter „Weitere Apps“ ein Link zur Übersichtsseite aller Apps (https://dieterstolpmann.github.io/; die einzelnen Apps stehen bewusst nicht in der App, damit eine neue App hier nichts ändert)

## Sprachen

Deutsch ist Standard, Englisch wählt man im Menü (oder auf der Anmeldeseite, oder mit `?sprache=en` in der Adresse).
Eine weitere Sprache braucht keinen Umbau: in `js/i18n.js` in `SPRACHEN` eintragen und in jeder Datei unter `js/lang/` einen Block mit ihrem Kürzel ergänzen. Fehlt ein Text, erscheint er auf Deutsch.

**Währung:** wählt jeder Haushalt im Menü (Euro, US-Dollar, britisches Pfund, Schweizer Franken). Es ändert sich nur das Zeichen, nichts wird umgerechnet. Weitere Währungen mit zwei Nachkommastellen: Kürzel in `js/rechnen.js` bei `WAEHRUNGEN` ergänzen.

Mengen und Abteilungen werden beim Tippen nach der eingestellten Sprache erkannt. Die Regeln je Sprache stehen in `js/einkauf.js`; für eine weitere Sprache gilt bis dahin die deutsche.

## Technik

Reines HTML, CSS und JavaScript (ES-Module), kein Build-Schritt. Beträge werden in ganzen Cent gerechnet.
Die Ablage ist in `js/speicher.js` gekapselt: gemeinsame Datenbank (Firestore) oder nur dieses Gerät (`?modus=lokal`).
Lokal starten: Ordner mit einem beliebigen Webserver ausliefern (zum Beispiel `python -m http.server`).

## Quellen, Lizenzen, Datenschutz

- In der App unter Menü → „Über die App“.
- Drittanbieter: [`THIRD-PARTY-NOTICES.txt`](THIRD-PARTY-NOTICES.txt). Symbole aus bzw. im Stil der [Feather Icons](https://feathericons.com) (MIT), der Geldschein nach [Lucide](https://lucide.dev) (ISC).
- Das App-Symbol wurde mit einer KI (Gemini) erzeugt; die App ist zusammen mit Claude Code gebaut.
- Alle Rechnungen ohne Gewähr.
- **Lizenz:** [MIT](LICENSE), © 2026 Dieter Stolpmann.

---

<a id="english"></a>
## English

CAVEplanner is a small household app for flat shares, couples and families: shopping lists, shared expenses, waste collection calendar, to-do list and emergency pantry. It runs as a web app (PWA) and can be added to your phone’s home screen. The interface is available in **German and English**.

**Try it:** https://dieterstolpmann.github.io/caveplanner/?sprache=en (without signing in: “Just try it locally”)

### Set it up for your own household

Every household needs its own (free) database. Step-by-step guide, no programming skills needed:
**https://dieterstolpmann.github.io/caveplanner/?einrichten=an&sprache=en**

In short: fork this repository and enable GitHub Pages → create a Firebase project (free “Spark” plan) and register a web app → put your values into [`js/firebase-config.js`](js/firebase-config.js) → enable Google sign-in and authorise `NAME.github.io` → create a Firestore database in **production mode** and publish [`firestore.rules`](firestore.rules) with your own Google address. No tables or fields have to be created by hand.

Each household picks its currency in the menu (euro, US dollar, pound sterling, Swiss franc); only the symbol changes, nothing is converted. Quantities and departments are recognised while typing according to the app language.

**Licence:** [MIT](LICENSE). Third-party components: [`THIRD-PARTY-NOTICES.txt`](THIRD-PARTY-NOTICES.txt). Provided without warranty.
