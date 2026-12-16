// To-do-Liste in der gemeinsamen Datenbank (Firestore). Wird von speicher-cloud.js benutzt; Firebase kommt von außen herein
// (fb = die geladenen Firebase-Module), damit sich das auch im Emulator mit dem npm-Paket testen lässt.
//
//   haushalte/haus/aufgaben/{id}   eine Aufgabe (Felder: siehe todo.js)
// Schreiben wird nicht abgewartet (auch ohne Netz). Geändert werden immer nur die betroffenen Felder.

export function erzeugeTodoCloud({ fb, db, hausRef, bei, meldeFehler }) {
  const aufgabenRef = fb.collection(hausRef, 'aufgaben');
  const ref = id => fb.doc(aufgabenRef, id);
  let aufgaben; // undefined = noch nicht geladen

  const abmelden = fb.onSnapshot(aufgabenRef, s => { aufgaben = s.docs.map(d => d.data()); bei(); }, meldeFehler);

  return {
    daten: () => aufgaben ?? null,
    neu(aufgabe) { fb.setDoc(ref(aufgabe.id), aufgabe).catch(meldeFehler); },
    aendere(id, teil) { fb.updateDoc(ref(id), teil).catch(meldeFehler); },
    // nur der eigene Eintrag unter „ruht“: die Zurückstellung der anderen bleibt
    stelleZurueck(id, person, wert) { fb.updateDoc(ref(id), { ['ruht.' + person]: wert ?? fb.deleteField() }).catch(meldeFehler); },
    loesche(id) { fb.deleteDoc(ref(id)).catch(meldeFehler); },
    stoppe() { abmelden(); },
  };
}
