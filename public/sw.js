const CACHE_VERSION = 'v1';
const CACHE_PREFIX = 'kura-vault-';
const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `${CACHE_PREFIX}dynamic-${CACHE_VERSION}`;

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/kura-icon.svg',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/apple-touch-icon.png',
  '/offline.html',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter(
            (name) =>
              name.startsWith(CACHE_PREFIX) &&
              name !== STATIC_CACHE &&
              name !== DYNAMIC_CACHE
          )
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;

  // Same-origin navigation: Network-First with cached index.html / offline.html fallback
  if (url.origin === self.location.origin && request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResp = await fetch(request);
          const cache = await caches.open(DYNAMIC_CACHE);
          if (networkResp.ok && networkResp.type !== 'opaque') {
            await cache.put('/index.html', networkResp.clone());
          }
          return networkResp;
        } catch {
          return (
            (await caches.match('/index.html')) ||
            (await caches.match('/offline.html')) ||
            new Response('Offline', { status: 503 })
          );
        }
      })()
    );
    return;
  }

  // Same-origin static assets (JS, CSS, SVG, PNG, Fonts): Cache-First
  if (
    url.origin === self.location.origin &&
    /\.(js|css|svg|png|ico|woff2?|webmanifest)$/.test(url.pathname)
  ) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        try {
          const networkResp = await fetch(request);
          const cache = await caches.open(STATIC_CACHE);
          if (networkResp.ok && networkResp.type !== 'opaque') {
            await cache.put(request, networkResp.clone());
          }
          return networkResp;
        } catch {
          return new Response('Asset unavailable offline', { status: 503 });
        }
      })()
    );
  }
});
