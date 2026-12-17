// Notvorrat in der gemeinsamen Datenbank (Firestore). Wird von speicher-cloud.js benutzt; Firebase kommt von außen herein
// (fb = die geladenen Firebase-Module), damit sich das auch im Emulator mit dem npm-Paket testen lässt.
//
//   haushalte/haus/vorrat/{id}   ein Artikel samt seinen Chargen (Felder: siehe vorrat.js)
// Schreiben wird nicht abgewartet (auch ohne Netz). Geändert werden immer nur die betroffenen Felder, bei Chargen nur die eine.

export function erzeugeVorratCloud({ fb, db, hausRef, bei, meldeFehler }) {
  const alleRef = fb.collection(hausRef, 'vorrat');
  const ref = id => fb.doc(alleRef, id);
  let alle = null; // null = noch nicht geladen
  const abmelden = fb.onSnapshot(alleRef, s => { alle = s.docs.map(d => d.data()); bei(); },
    err => { alle = []; meldeFehler(err); bei(); });

  return {
    daten: () => alle,
    // Einzeln schreiben, nicht als Stapel: Die Sicherheitsregeln erlauben je Stapel nur wenige Nachschlagevorgänge
    neu(liste) { for (const a of liste) fb.setDoc(ref(a.id), a).catch(meldeFehler); },
    aendere(id, teil) { fb.updateDoc(ref(id), teil).catch(meldeFehler); },
    setzeCharge(id, cid, charge) { fb.updateDoc(ref(id), { ['chargen.' + cid]: charge ?? fb.deleteField() }).catch(meldeFehler); },
    loesche(id) { fb.deleteDoc(ref(id)).catch(meldeFehler); },
    stoppe() { abmelden(); },
  };
}
