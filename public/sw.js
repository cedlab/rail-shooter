// Service worker : réseau d'abord (toujours la dernière version, cohérente), cache seulement hors ligne
const CACHE = 'robostrike-v7';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'vendor/three.module.min.js',
  'js/main.js', 'js/game.js', 'js/world.js', 'js/textures.js', 'js/effects.js', 'js/entities.js', 'js/boss.js',
  'js/weapon.js', 'js/weapons.js', 'js/input.js', 'js/hud.js', 'js/audio.js', 'js/settings.js', 'js/scores.js', 'js/util.js',
  'js/levels/index.js', 'js/levels/level1.js', 'js/levels/level2.js', 'js/levels/level3.js', 'js/levels/level4.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // « no-cache » : revalide auprès du serveur (ETag) au lieu de servir une vieille copie du cache HTTP
      const res = await fetch(req, { cache: 'no-cache' });
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      throw err;
    }
  })());
});
