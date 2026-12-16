// Müllkalender in der gemeinsamen Datenbank (Firestore). Wird von speicher-cloud.js benutzt; Firebase kommt von außen herein
// (fb = die geladenen Firebase-Module), damit sich das auch im Emulator mit dem npm-Paket testen lässt.
//
//   haushalte/haus/meta/muellplan   { v, termine: [{d, s}], importiert: {von, am}, inklusive? (freie Restmüll-Leerungen), vorlauf? {Jahr: Korrektur des Zählers} }
//   haushalte/haus/muellHaken/{d_s} { d, s, raus?, rein?, nicht? }   je {von, am}
// Termine und Haken liegen getrennt: ein neuer Import löscht keine Haken. Schreiben wird nicht abgewartet (auch ohne Netz).

export function erzeugeMuellCloud({ fb, db, hausRef, bei, meldeFehler }) {
  const planRef = fb.doc(hausRef, 'meta', 'muellplan');
  const hakenRef = fb.collection(hausRef, 'muellHaken');
  let plan; // undefined = noch nicht geladen
  let haken;

  const abmelder = [
    fb.onSnapshot(planRef, s => { plan = s.exists() ? s.data() : null; bei(); }, meldeFehler),
    fb.onSnapshot(hakenRef, s => { haken = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); bei(); }, meldeFehler),
  ];

  return {
    daten: () => (plan === undefined || haken === undefined ? null : { termine: plan?.termine ?? [], importiert: plan?.importiert ?? null, inklusive: plan?.inklusive, vorlauf: plan?.vorlauf, haken }),
    setzeTermine(termine, importiert) { fb.setDoc(planRef, { v: 1, termine, importiert }, { merge: true }).catch(meldeFehler); },
    setzeInklusive(anzahl) { fb.setDoc(planRef, { v: 1, inklusive: anzahl }, { merge: true }).catch(meldeFehler); },
    setzeVorlauf(jahr, anzahl) { fb.setDoc(planRef, { v: 1, vorlauf: { [jahr]: anzahl } }, { merge: true }).catch(meldeFehler); },
    setzeHaken(termin, feld, wert) {
      const [d, s] = termin.split('_');
      // merge: Haken anderer in anderen Feldern bleiben erhalten, auch wenn gleichzeitig getippt wird
      fb.setDoc(fb.doc(hakenRef, termin), { d, s, [feld]: wert ?? fb.deleteField() }, { merge: true }).catch(meldeFehler);
    },
    stoppe() { abmelder.forEach(f => f()); },
  };
}
