// Alle Bausteine (Bereiche) der App. Ein neuer Baustein bekommt eine eigene Datei und wird hier eingetragen.
// Ein Baustein ist ein Objekt; außer id und zeichne ist alles freiwillig:
//   id                      Bereich in der Leiste unten (siehe icons.js, BEREICHE)
//   tabs(tab), zeichne(tab), nachZeichnen(tab)    zweites Menü oben, Seiteninhalt, Nacharbeit
//   kopfStand()             Betrag oben rechts (in Cent) oder null
//   neuKnopf(tab), neu()    Plus-Knopf: sichtbar? / angetippt
//   marke()                 'test', 'produktiv' oder '' für das Schild neben dem Titel
//   block, einstellungen()  Überschrift und Inhalt auf der Menü-Seite
//   aktionen                { name: (dataset, knopf) => … } für Knöpfe mit data-aktion="name"
//   eingabe(el), aenderung(el)                    Tippen bzw. Ändern in einem Feld
//   seitenwechsel(), datenGeaendert()             Seite gewechselt / Daten haben sich geändert
//   hinweis()               HTML, das über allen anderen Seiten steht (oder '')
//   abonniere(neuMalen)     eigene Datenquelle: neuMalen() aufrufen, wenn sich dort etwas ändert
//   zeichnetSelbst          true: bei Datenänderungen zeichnet der Baustein selbst neu
//   testGemerkt(), testFortsetzen(), testEnde()   eigener Testmodus
import { finanzen } from './finanzen-ui.js';
import { einkaufen } from './einkauf-ui.js';
import { muell } from './muell-ui.js';

export const BAUSTEINE = [finanzen, einkaufen, muell];
export const baustein = id => BAUSTEINE.find(b => b.id === id);
