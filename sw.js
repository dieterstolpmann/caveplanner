// Service Worker: macht die Seite installierbar und hält die App-Dateien offline verfügbar.
// Die Daten selbst liegen nicht hier (Prototyp: localStorage, später Firebase).
importScripts('version.js'); // setzt self.APP_VERSION
const CACHE = 'caveplanner-v' + self.APP_VERSION;
const DATEIEN = [
  './', 'index.html', 'version.js', 'manifest.webmanifest', 'css/style.css', 'icon-192.png', 'icon-512.png', 'favicon.png',
  'js/app.js', 'js/bericht.js', 'js/icons.js', 'js/i18n.js', 'js/rechnen.js', 'js/import.js', 'js/speicher.js', 'js/speicher-lokal.js', 'js/speicher-cloud.js', 'js/firebase-config.js', 'js/debug.js', 'js/finanz-test.js', 'js/gemeinsam.js', 'js/bausteine.js', 'js/finanzen-ui.js', 'js/haushalt.js', 'js/menue.js', 'js/anmeldung.js',
  'js/lang/alle.js', 'js/lang/app.js', 'js/lang/einkauf.js', 'js/lang/hilfe.js', 'js/einkauf.js', 'js/einkauf-ui.js', 'js/einkauf-test.js', 'js/einkauf-abtwahl.js', 'js/einkauf-sync.js', 'js/einkauf-cloud.js', 'js/einkauf-start.js', 'js/einkauf-start-daten.js',
  'js/testmodus.js', 'js/muell.js', 'js/muell-ui.js', 'js/muell-ablage.js', 'js/muell-cloud.js', 'js/lang/muell.js', 'js/mitglieder-cloud.js',
  'js/todo.js', 'js/todo-ui.js', 'js/todo-ablage.js', 'js/todo-cloud.js', 'js/lang/todo.js',
  'js/huelle.js', 'js/lang/huelle.js', 'js/meldungen.js', 'js/meldungen-plan.js', 'js/lang/meldungen.js', 'js/vorrat.js', 'js/vorrat-ui.js', 'js/vorrat-ablage.js', 'js/vorrat-cloud.js', 'js/lang/vorrat.js',
  'js/seitenhilfe.js', 'js/info.js', 'js/lang/info.js', 'js/installation.js', 'js/anleitung.js', 'js/lang/anleitung.js', 'js/familie.js', 'js/lang/familie.js', 'firestore.rules', 'THIRD-PARTY-NOTICES.txt',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

// Nur eigene Dateien: erst Netz (so sieht man Updates sofort), bei Fehler der Zwischenspeicher.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(antwort => {
      const kopie = antwort.clone();
      caches.open(CACHE).then(c => c.put(e.request, kopie));
      return antwort;
    }).catch(() => caches.match(e.request))
  );
});
