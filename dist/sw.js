// Service Worker Turni Corvetto — network-first, cache aggressiva invalidata
const APP_BASE = new URL('./', self.registration.scope).pathname;
const CACHE_NAME = 'turni-corvetto-static-v10';

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => caches.delete(k)));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(APP_BASE)) return;

  // HTML e JS: sempre rete, niente cache stale
  const isNav = event.request.mode === 'navigate';
  const isCode = /\.(js|css|html|webmanifest)(\?|$)/.test(url.pathname) || isNav;

  if (isCode) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' }).catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    fetch(event.request).then(response => {
      if (response && response.status === 200 && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)));
      }
      return response;
    }).catch(() => caches.match(event.request))
  );
});
