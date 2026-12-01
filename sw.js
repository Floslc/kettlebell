// Incrémente CACHE à chaque mise à jour de l'app pour forcer le rafraîchissement.
const CACHE = 'kb-v4';
const ASSETS = ['./', './index.html', './style.css', './app.js', './program.js', './exercises.js', './vendor/gsap.min.js', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

// Illustrations des fiches : lues dans exercises.js pour être disponibles hors ligne.
self.window = self;
try { importScripts('./exercises.js'); } catch (e) { /* fiches indisponibles : l'app reste utilisable */ }
const IMAGES = [...new Set(Object.values(self.EXERCISES || {}).flatMap(f => f.images || []))].map(p => './' + p);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...ASSETS, ...IMAGES])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Cache d'abord (hors ligne), mise à jour en arrière-plan.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
