// Service worker : jeu jouable hors ligne une fois chargé (stratégie « stale-while-revalidate »)
const CACHE = 'robostrike-v1';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'vendor/three.module.min.js',
  'js/main.js', 'js/game.js', 'js/world.js', 'js/textures.js', 'js/effects.js', 'js/entities.js', 'js/boss.js',
  'js/weapon.js', 'js/input.js', 'js/hud.js', 'js/audio.js', 'js/settings.js', 'js/scores.js', 'js/util.js',
  'js/levels/index.js', 'js/levels/level1.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
    return cached || net;
  }));
});
