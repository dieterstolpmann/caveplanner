// Einkaufslisten in der gemeinsamen Datenbank (Firestore). Wird von speicher-cloud.js benutzt; Firebase kommt von außen herein
// (fb = die geladenen Firebase-Module), damit sich das auch im Emulator mit dem npm-Paket testen lässt.
//
// Aufbau der Dokumente und der Abgleich: siehe einkauf-sync.js. Wichtig:
// - Schreiben wird NICHT abgewartet. Firestore zeigt eigene Änderungen sofort aus dem Zwischenspeicher und schickt sie nach,
//   sobald Empfang da ist (Einkaufen im Laden, oft ohne Netz).
// - Jedes Mal, wenn sich Daten ändern (eigene oder fremde), wird Z neu aus den Dokumenten gebaut und die Oberfläche benachrichtigt.
import { baueZ, momentaufnahme, unterschied, geraetLesen, geraetSichern, vergibTs } from './einkauf-sync.js';

// Die Sicherheitsregeln schlagen je Schreibvorgang einmal nach (höchstens 20 je Stapel erlaubt) – darum kleine Stapel.
const STAPEL = 8;

export function erzeugeEinkaufCloud({ fb, db, hausRef, ich, bei, meldeFehler }) {
  const listenRef = fb.collection(hausRef, 'einkaufListen');
  const eintraegeRef = fb.collection(hausRef, 'einkaufEintraege');
  const metaRef = fb.doc(hausRef, 'meta', 'einkauf');

  const roh = { listen: [], eintraege: [], meta: null };
  const da = { l: false, e: false, m: false };
  let z = null; // aktueller Zustand (null, solange nichts geladen ist)
  let basis = new Map(); // so sieht die Datenbank nach unserem Wissen aus
  let leer = false; // die Datenbank hat bestätigt: es gibt noch nichts

  function pruefe() {
    if (!(da.l && da.e && da.m)) return;
    z = baueZ(roh, geraetLesen(), ich);
    basis = momentaufnahme(z); // fremde Änderungen sind jetzt „bekannt“ und werden nie zurückgeschrieben
    bei();
  }

  const abmelder = [
    // Mit Metadaten, damit man merkt, ob „nichts da“ nur aus dem Zwischenspeicher kommt oder vom Server bestätigt ist
    fb.onSnapshot(metaRef, { includeMetadataChanges: true }, s => {
      roh.meta = s.exists() ? s.data() : null;
      leer = !s.exists() && !s.metadata.fromCache;
      da.m = s.exists() || !s.metadata.fromCache;
      pruefe();
    }, meldeFehler),
    fb.onSnapshot(listenRef, s => { roh.listen = s.docs.map(d => d.data()); da.l = true; pruefe(); }, meldeFehler),
    fb.onSnapshot(eintraegeRef, s => { roh.eintraege = s.docs.map(d => d.data()); da.e = true; pruefe(); }, meldeFehler),
  ];

  function sende(ops) {
    const schritte = [];
    const meta = {};
    for (const { k, daten, weg, fehlt } of ops) {
      const id = k.slice(2);
      if (k.startsWith('l/')) schritte.push(b => (weg ? b.delete(fb.doc(listenRef, id)) : b.set(fb.doc(listenRef, id), daten)));
      else if (k.startsWith('e/')) schritte.push(b => (weg ? b.delete(fb.doc(eintraegeRef, id)) : b.set(fb.doc(eintraegeRef, id), daten)));
      else if (k.startsWith('k/')) (meta.katalog ??= {})[id] = weg ? fb.deleteField() : fehlt ? { ...daten, ...Object.fromEntries(fehlt.map(f => [f, fb.deleteField()])) } : daten;
      else if (k === 'laeden') meta.laeden = daten;
      else if (k === 'abtListe') meta.abtListe = weg ? fb.deleteField() : daten;
    }
    // Das Meta-Dokument gibt es nach dem allerersten Schreiben immer (daran erkennt leer(), dass schon jemand angefangen hat)
    if (Object.keys(meta).length || !roh.meta) schritte.unshift(b => b.set(metaRef, { v: 1, ...meta }, { merge: true }));
    for (let i = 0; i < schritte.length; i += STAPEL) {
      const b = fb.writeBatch(db);
      for (const s of schritte.slice(i, i + STAPEL)) s(b);
      b.commit().catch(meldeFehler); // nicht abwarten
    }
  }

  return {
    modus: 'cloud',
    ich,
    daten: () => z,
    bereit: () => z !== null,
    leer: () => leer,
    // Z (von der Oberfläche geändert) in die Datenbank übertragen: nur was sich gegenüber dem bekannten Stand geändert hat
    speichere(neu) {
      vergibTs(neu);
      geraetSichern(neu);
      if (!z) return;
      z = neu;
      const jetzt = momentaufnahme(neu);
      const ops = unterschied(basis, jetzt);
      basis = jetzt;
      if (ops.length) sende(ops);
    },
    stoppe() { abmelder.forEach(f => f()); },
  };
}
