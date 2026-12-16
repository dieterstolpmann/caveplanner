// To-do-Liste in der gemeinsamen Datenbank (Firestore). Wird von speicher-cloud.js benutzt; Firebase kommt von außen herein
// (fb = die geladenen Firebase-Module), damit sich das auch im Emulator mit dem npm-Paket testen lässt.
//
//   haushalte/haus/aufgaben/{id}                 eine Aufgabe für alle (Felder: siehe todo.js)
//   haushalte/haus/privat/{mail}/aufgaben/{id}   eine private Aufgabe: die Regeln lassen nur dieses Konto heran
// Nach außen ist es eine Liste; private Aufgaben tragen „privat: true“ (gespeichert wird das Feld nicht, der Ort sagt es).
// Schreiben wird nicht abgewartet (auch ohne Netz). Geändert werden immer nur die betroffenen Felder.

export function erzeugeTodoCloud({ fb, db, hausRef, ich, bei, meldeFehler }) {
  const alleRef = fb.collection(hausRef, 'aufgaben');
  const eigeneRef = fb.collection(hausRef, 'privat', ich, 'aufgaben');
  const ref = (id, privat) => fb.doc(privat ? eigeneRef : alleRef, id);
  let alle, eigene; // undefined = noch nicht geladen

  const daten = () => (alle && eigene ? [...alle, ...eigene] : null);
  const istPrivat = id => !!eigene?.some(a => a.id === id);
  const ohne = ({ privat, ...rest }) => rest;
  const abmelden = [
    fb.onSnapshot(alleRef, s => { alle = s.docs.map(d => d.data()); bei(); }, meldeFehler),
    // Scheitert nur das private Fach, bleibt die gemeinsame Liste benutzbar
    fb.onSnapshot(eigeneRef, s => { eigene = s.docs.map(d => ({ ...d.data(), privat: true })); bei(); },
      err => { eigene = []; meldeFehler(err); bei(); }),
  ];

  return {
    daten,
    neu(aufgabe) { fb.setDoc(ref(aufgabe.id, aufgabe.privat), ohne(aufgabe)).catch(meldeFehler); },
    // Wird „privat“ umgestellt, zieht die Aufgabe um (beides in einem Schritt, damit nichts verloren geht)
    aendere(id, teil) {
      const war = istPrivat(id), wird = teil.privat ?? war;
      const alt = daten()?.find(a => a.id === id);
      if (alt && wird !== war) {
        const stapel = fb.writeBatch(db);
        stapel.set(ref(id, wird), ohne({ ...alt, ...teil }));
        stapel.delete(ref(id, war));
        stapel.commit().catch(meldeFehler);
      } else fb.updateDoc(ref(id, war), ohne(teil)).catch(meldeFehler);
    },
    // setzt nur den genannten Eintrag unter „ruht“ (die App nutzt „alle“)
    stelleZurueck(id, person, wert) { fb.updateDoc(ref(id, istPrivat(id)), { ['ruht.' + person]: wert ?? fb.deleteField() }).catch(meldeFehler); },
    loesche(id) { fb.deleteDoc(ref(id, istPrivat(id))).catch(meldeFehler); },
    stoppe() { abmelden.forEach(f => f()); },
  };
}
