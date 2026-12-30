/* plekje: keeps the start screen and the apps working without internet.
   The newest version comes first; the saved copy is used when the network is slow or gone.
   Change CACHE whenever you upload new files, so phones pick them up.
   Every app on the same github.io address shares its caches, so this only touches its own. */
const CACHE = 'plekje-2.4.1';
const FILES = ['./', 'hub.css', 'hub.js', 'backup.js', 'rain.js', 'home.css', 'home.js', 'manifest.webmanifest',
  'figures/kentekentje.svg', 'figures/rondje.svg', 'figures/kiesje.svg', 'figures/restje.svg', 'figures/buitje.svg', 'figures/tripje.svg',
  'kentekentje/', 'kentekentje/style.css', 'kentekentje/figures.js', 'kentekentje/english.js', 'kentekentje/app.js',
  'rondje/', 'rondje/app.css', 'rondje/data.js', 'rondje/figures.js', 'rondje/app.js',
  'kiesje/', 'kiesje/style.css', 'kiesje/figures.js', 'kiesje/titles.js', 'kiesje/english.js', 'kiesje/app.js',
  'restje/', 'restje/app.css', 'restje/data.js', 'restje/figures.js', 'restje/import.js', 'restje/scan.js', 'restje/app.js',
  'buitje/', 'buitje/app.css', 'buitje/map.js', 'buitje/app.js', 'buitje/img/wordmark-light.png', 'buitje/img/wordmark-dark.png',
  'tripje/', 'tripje/app.css', 'tripje/figures.js', 'tripje/packing.js', 'tripje/app.js',
  'fonts/GoogleSans-Regular.woff', 'fonts/GoogleSans-Medium.woff', 'fonts/GoogleSans-SemiBold.woff', 'fonts/GoogleSans-Bold.woff',
  'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('plekje-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), url = new URL(request.url);
    const key = url.origin + url.pathname.replace(/index\.html$/, '');
    const saved = await cache.match(key);
    const fresh = fetch(request).then((res) => { if (res.ok && !res.redirected) e.waitUntil(cache.put(key, res.clone())); return res; });
    if (!saved) return fresh;
    fresh.catch(() => {}); // the saved copy may win the race
    return Promise.race([fresh.then((res) => (res.ok ? res : saved)).catch(() => saved), new Promise((ok) => setTimeout(() => ok(saved), 2500))]);
  })());
});
