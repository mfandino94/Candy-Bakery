// Lets the installed app open without internet. Online, the newest files always win and refresh the copy.
self.window = self; // rules.js puts the recipes on window, and they name every picture
importScripts('rules.js');
const pictures = ['bowlEmpty', 'map', 'mapTall', 'kitchen', ...self.GAME_RULES.recipes.flatMap((r) => [r.id, `${r.id}Oven`, `${r.id}Oops`, `${r.batter}Lumpy`, `${r.batter}Smooth`, ...self.GAME_RULES.shelf(r)])];
const files = ['./', 'app.webmanifest', 'style.css', 'ga-kernel.js', 'rules.js', 'i18n.js', 'main.js', 'i18n/en.json', 'fonts/lexend.woff2', 'icons/192.png', 'icons/512.png',
  ...new Set(pictures.map((p) => `assets/${p}.webp`))];

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open('candy-bakery').then((c) => c.addAll(files))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open('candy-bakery');
    try {
      const fresh = await fetch(e.request);
      if (fresh.status === 200) e.waitUntil(cache.put(e.request, fresh.clone()));
      return fresh;
    } catch (err) {
      const saved = await cache.match(e.request, { ignoreSearch: true });
      if (saved) return saved;
      throw err;
    }
  })());
});
