/// <reference lib="webworker" />
// Service worker : tout le build (app, police, images RepDB, schémas) est mis en cache pour le hors ligne.
// Publié sous le même nom que l'ancien (sw.js) : l'iPhone remplace l'ancienne version tout seul.
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { clientsClaim } from 'workbox-core';

declare let self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

// L'ancienne version vanilla stockait tout dans les caches « kb-v1 » à « kb-v4 » : on les supprime.
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^kb-v\d+$/.test(k)).map(k => caches.delete(k)))));
});
