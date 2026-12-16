// Mitgliederliste (haushalte/haus, Feld „mitglieder“ = {E-Mail: {von, am, person?, dabei?}}) in der gemeinsamen Datenbank.
// Geschrieben werden immer nur die Einträge, um die es geht – nie die ganze Liste: Ein Gerät mit veraltetem Stand würde
// sonst die Änderungen der anderen zurückdrehen und dabei jemanden aussperren.
// Firebase kommt von außen herein (fb), damit sich das auch im Emulator testen lässt.

// Die Adresse enthält Punkte, darum FieldPath statt „mitglieder.adresse“
const feld = (fb, mail) => new fb.FieldPath('mitglieder', mail);

// Beim Öffnen der App: sich selbst als „dabei“ vermerken (bzw. als Besitzer eintragen).
// Entschieden wird nach dem Stand auf dem Server, nie nach dem Zwischenspeicher (ohne Netz: Fehler, dann beim nächsten Mal).
export async function meldeDabei({ fb, hausRef, mail, zeit }) {
  const stand = await fb.getDocFromServer(hausRef);
  if (!stand.exists()) return;
  const eintrag = stand.data().mitglieder?.[mail];
  if (eintrag?.dabei) return;
  await fb.updateDoc(hausRef, feld(fb, mail), eintrag ? { ...eintrag, dabei: zeit } : { von: mail, am: zeit, dabei: zeit });
}

// Einladen und Entfernen: aus „vorher“ und „nachher“ nur die Unterschiede übertragen. Gibt es keine, passiert nichts.
export function speichereMitglieder({ fb, hausRef, vorher, nachher }) {
  const paare = [];
  for (const [mail, eintrag] of Object.entries(nachher)) {
    if (JSON.stringify(vorher[mail]) !== JSON.stringify(eintrag)) paare.push(feld(fb, mail), JSON.parse(JSON.stringify(eintrag)));
  }
  for (const mail of Object.keys(vorher)) if (!(mail in nachher)) paare.push(feld(fb, mail), fb.deleteField());
  return paare.length ? fb.updateDoc(hausRef, ...paare) : Promise.resolve();
}

// Das eigene Google-Konto fest mit einer Person verbinden (Feld „konten“). Die Regel-Vorlage erlaubt das jedem
// Mitglied genau einmal (firestore.rules); wo die Regeln es nicht erlauben, lehnt die Datenbank ab.
export const verbindeKonto = ({ fb, hausRef, mail, person }) => fb.updateDoc(hausRef, new fb.FieldPath('konten', mail), person);
