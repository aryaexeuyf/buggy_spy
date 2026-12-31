/* BUGGY-SPY Service Worker — GitHub Pages Ready (Relative Paths) */
const CACHE_NAME = 'buggy-spy-pwa-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];
const OPTIONAL_ICONS = [
  './icon-app.png',
  './icon-app.jpg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache core assets safely
    await Promise.allSettled(
      CORE_ASSETS.map((url) =>
        fetch(url, { cache: 'reload' }).then((res) => {
          if (res && res.ok) return cache.put(url, res.clone());
        })
      )
    );
    // Probe optional app icons without failing install if one does not exist
    await Promise.allSettled(
      OPTIONAL_ICONS.map((url) =>
        fetch(url, { cache: 'no-cache' }).then((res) => {
          if (res && res.ok) return cache.put(url, res.clone());
        })
      )
    );
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k !== CACHE_NAME && k.startsWith('buggy-spy-pwa-'))
        .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept Firebase, analytics, or external API calls
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network first, fallback to cached index.html (shows custom offline overlay!)
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith((async () => {
      try {
        const netRes = await fetch(req);
        if (netRes && netRes.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put('./index.html', netRes.clone());
        }
        return netRes;
      } catch (_) {
        const cache = await caches.open(CACHE_NAME);
        return (
          (await cache.match(req)) ||
          (await cache.match('./index.html')) ||
          (await cache.match('./'))
        );
      }
    })());
    return;
  }

  // Same-origin static assets (manifest, icons): cache-first with background refresh
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);
    const fetchPromise = fetch(req)
      .then((res) => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      })
      .catch(() => cached);
    return cached || fetchPromise;
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});