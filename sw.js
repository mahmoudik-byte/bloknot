const CACHE = 'bloknot-v41-data-integrity';
const ASSETS = ['./', './index.html', './voice-capture.js', './widget-modes.js', './manifest.json', './icon-192.png', './icon-512.png'];
const base = new URL(self.registration.scope);
const paths = new Set(ASSETS.map(path => new URL(path, base).pathname));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k.startsWith('bloknot-') && k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Страница обновления и копируемый скрипт всегда загружаются напрямую.
  if (url.origin !== base.origin || !paths.has(url.pathname)) return;
  e.respondWith(
    caches.open(CACHE).then(cache => {
      const key = url.origin + url.pathname;
      const cached = () => cache.match(key);
      if (e.request.mode === 'navigate') {
        return fetch(e.request).then(response => response.ok ? response : cached().then(hit => hit || response))
          .catch(async error => (await cached()) || Promise.reject(error));
      }
      return cached().then(hit => hit || fetch(e.request));
    })
  );
});
