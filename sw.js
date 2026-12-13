// Network first: online you always get the newest version; offline you get the saved copy.
// Tide and weather requests are not cached here (index.html stores them itself, with their time).
const CACHE = 'vt-tides-v4';
const SHELL = ['./', 'manifest.webmanifest', 'img/scene.webp', 'img/layers/beach-sky.webp', 'img/layers/sun.webp', 'img/layers/moon.webp', 'img/layers/front.webp', 'img/layers/rocks-trunk.webp', 'img/layers/palm-leaves.webp',
  'img/layers/gull-fly.webp', 'img/layers/crab-rest.webp', 'img/icons/icon-192.png', 'img/icons/icon-512.png'];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Patrick+Hand&family=Itim&family=Nunito:wght@400;600;800&display=swap&subset=vietnamese';   // same as in index.html
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// the handwriting fonts too, so even the first day offline looks right (if this fails, the app still installs)
async function saveFonts(cache) {
  try {
    const r = await fetch(FONT_CSS), css = await r.clone().text();
    if (!r.ok) return;
    await cache.put(FONT_CSS, r);
    const files = [...css.matchAll(/\/\* (latin|vietnamese) \*\/[^}]*?url\((https:[^)]+)\)/g)].map(m => m[2]);
    await Promise.all([...new Set(files)].map(f => cache.add(f)));
  } catch (e) {}
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(f => new Request(f, { cache: 'reload' }))).then(() => saveFonts(c))).then(() => self.skipWaiting()));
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
    // ignoreVary: Google marks its fonts as "different for every kind of request", so without it they are never found again
    const kept = () => cache.match(e.request, { ignoreSearch: e.request.mode === 'navigate', ignoreVary: true });
    // 'no-cache' = always ask the server if there is a newer file (the browser may keep an old one for hours)
    const net = fetch(e.request, url.origin === location.origin ? { cache: 'no-cache' } : {});
    e.waitUntil(net.then(r => { if (r.ok || r.type === 'opaque') return cache.put(e.request, r.clone()); }).catch(() => {}));
    // Wi-Fi without internet: do not wait forever, after 3 seconds show the saved copy
    const slow = new Promise(ok => setTimeout(ok, 3000)).then(kept).then(hit => hit || net);
    try { return await Promise.race([net, slow]); }
    catch (err) { const hit = await kept(); if (hit) return hit; throw err; }
  })());
});
