const CACHE = 'constance-v2';
const FICHIERS = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './icones/icone-180.png',
  './icones/icone-192.png',
  './icones/icone-512.png',
  './polices/el-messiri.woff2',
  './js/app.js',
  './js/bilan.js',
  './js/calendrier.js',
  './js/dates.js',
  './js/dom.js',
  './js/idees.js',
  './js/modele.js',
  './js/regles.js',
  './js/semaines.js',
  './js/stockage.js',
  './js/zellige.js',
  './js/ecrans/aujourdhui.js',
  './js/ecrans/commun.js',
  './js/ecrans/progression.js',
  './js/ecrans/semaine.js'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FICHIERS)));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(c => c.startsWith('constance-') && c !== CACHE).map(c => caches.delete(c))))
    .then(() => self.clients.claim()));
});

// Réseau d'abord, pour recevoir les mises à jour ; cache en secours hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const reponse = await fetch(e.request);
      if (reponse.ok) e.waitUntil(cache.put(e.request, reponse.clone()));
      return reponse;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) ?? Response.error();
    }
  })());
});
