/* Service worker: сторінка відкривається й без інтернету.
   Усі файли — спершу з мережі (з перевіркою, чи не змінились), тож оновлення сайту видно одразу.
   Без мережі — остання збережена копія. */
const V = 'svitlo-v6';
const SHELL = ['./', 'index.html', 'assets/css/style.css', 'assets/js/config.js', 'assets/js/sky.js', 'assets/js/app.js', 'assets/js/address.js', 'assets/js/blocks.js', 'assets/js/mascot.js', 'assets/img/icon.svg', 'assets/img/icon-192.png', 'manifest.webmanifest', 'data/schedule.json', 'data/rates.json', 'data/transport.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = new Request(u.origin + u.pathname);
  // мережа (no-cache: браузер перепитує сервер, чи файл змінився), без мережі — кеш
  e.respondWith(fetch(e.request, { cache: 'no-cache' })
    .then(r => { if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(key, copy)); } return r; })
    .catch(() => caches.match(key).then(hit => hit || (e.request.mode === 'navigate' ? caches.match(new Request(u.origin + u.pathname.replace(/[^/]*$/, ''))) : undefined))));
});
