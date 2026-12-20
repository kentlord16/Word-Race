// The web game registers after load. Native apps already ship these files locally.
const ROOT = new URL('./', self.location.href).href;
const PREFIX = 'word-race-' + new URL(ROOT).pathname + '-';
const CACHE = PREFIX + '__BUILD__';
const ASSETS = /*__ASSETS__*/ [];
const INDEX = new URL('index.html', ROOT).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Replace the current build only after the new one is usable offline. Limit
    // concurrent downloads so warming later floors doesn't compete with play.
    const files = ['./index.html', './manifest.webmanifest', './icon-192.png', ...ASSETS];
    for (let i = 0; i < files.length; i += 6) {
      await cache.addAll(files.slice(i, i + 6));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Other games and sites may share this origin. Clean up this scope only.
    for (const key of await caches.keys()) {
      if (key === CACHE) continue;
      const legacy = /^word-race-[a-z0-9]+$/.test(key) && await caches.match(INDEX, { cacheName: key });
      if (key.startsWith(PREFIX) || legacy) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(ROOT) || req.url.startsWith(ROOT + 'api/')) return;
  const url = new URL(req.url);
  // Landing on a challenge or campaign link uses the same shell. Credits,
  // privacy and support pages must never replace the offline game.
  const page = url.origin + url.pathname;
  const key = req.mode === 'navigate' && (page === ROOT || page === INDEX) ? INDEX : req;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // The module loader may send Origin where cache.addAll did not.
    // Vary: Origin must not hide our own content-hashed static assets.
    const asset = req.url.startsWith(ROOT + 'assets/');
    const hit = await cache.match(key, { ignoreVary: asset });
    if (asset && hit) return hit;
    let res;
    try {
      res = await fetch(req);
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
    if (!res.ok) return hit || res;
    // This build's index matches its hashed assets. A new index is installed
    // with its own worker, so an interrupted update keeps the old copy usable.
    if (key !== INDEX) await cache.put(key, res.clone()).catch(() => {});
    return res;
  })());
});
