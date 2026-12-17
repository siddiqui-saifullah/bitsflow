const CACHE_NAME = '__BITSFLOW_SW_CACHE__';
const FALLBACK_CACHE = 'bitsflow-pwa-v3';
const ACTIVE_CACHE = CACHE_NAME.startsWith('__') ? FALLBACK_CACHE : CACHE_NAME;

const CORE_ASSETS = [
  '/',
  '/site.webmanifest',
  '/logo.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/favicon.ico',
];

const PRECACHE_CHUNKS = __BITSFLOW_PRECACHE_ASSETS__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(ACTIVE_CACHE)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('bitsflow-pwa-') && key !== ACTIVE_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();

      // Warm up lazy JS/CSS chunks quietly so every tool works offline
      if (Array.isArray(PRECACHE_CHUNKS) && PRECACHE_CHUNKS.length > 0) {
        try {
          const cache = await caches.open(ACTIVE_CACHE);
          const batchSize = 8;
          for (let i = 0; i < PRECACHE_CHUNKS.length; i += batchSize) {
            const slice = PRECACHE_CHUNKS.slice(i, i + batchSize);
            await Promise.allSettled(
              slice.map(async (assetUrl) => {
                const hit = await cache.match(assetUrl);
                if (!hit) {
                  await cache.add(assetUrl);
                }
              }),
            );
          }
        } catch {
          // Best-effort background precache
        }
      }
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // SPA navigation: serve fresh when online, instant cached shell when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(ACTIVE_CACHE).then((cache) => cache.put('/', copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = (await caches.match(url.pathname)) || (await caches.match('/'));
          return cached || Response.error();
        }),
    );
    return;
  }

  // Built static assets, fonts & icons: cache-first with background network populate
  if (
    url.pathname.startsWith('/assets/') ||
    /\.(png|ico|svg|woff2?|webmanifest)$/i.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(ACTIVE_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
  }
});
