// Network first: online you always get the newest version; offline you get the saved copy.
// Tide and weather requests are not cached here (index.html stores them itself, with their time).
const CACHE = 'vt-tides-v1';
const SHELL = ['./', 'manifest.webmanifest', 'img/beach.webp', 'img/beach-data.js', 'img/icons/icon-192.png', 'img/icons/icon-512.png'];
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('vt-tides-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !FONTS.includes(url.origin))) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request);
      if (r.ok || r.type === 'opaque') e.waitUntil(cache.put(e.request, r.clone()));
      return r;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
      if (hit) return hit;
      throw err;
    }
  })());
});
