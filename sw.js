/* Service worker: сторінка відкривається й без інтернету.
   Дані (data/*.json) — спершу з мережі, без мережі — останні збережені.
   Решта файлів — з кешу, у фоні оновлюються. */
const V = 'svitlo-v4';
const SHELL = ['./', 'index.html', 'assets/css/style.css', 'assets/js/config.js', 'assets/js/sky.js', 'assets/js/app.js', 'assets/js/address.js', 'assets/js/blocks.js', 'assets/js/mascot.js', 'assets/img/icon.svg', 'assets/img/icon-192.png', 'manifest.webmanifest', 'data/schedule.json', 'data/rates.json', 'data/transport.json'];

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = u.pathname.endsWith('/') ? new Request(u.origin + u.pathname) : new Request(u.origin + u.pathname);
  if (u.pathname.includes('/data/')) { // мережа, потім кеш
    e.respondWith(fetch(e.request).then(r => { if (r.ok) caches.open(V).then(c => c.put(key, r.clone())); return r; }).catch(() => caches.match(key)));
    return;
  }
  e.respondWith(caches.match(key).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) caches.open(V).then(c => c.put(key, r.clone())); return r; }).catch(() => hit);
    return hit || net;
  }));
});
