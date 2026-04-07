const CACHE_VERSION = 'v1';
const CACHE_NAME = `scan2tray-${CACHE_VERSION}`;

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/cdcaa044-9f49-4351-b1c0-e89676b9545e.png',
  '/manifest.json'
];

const API_CACHE_NAME = `scan2tray-api-${CACHE_VERSION}`;
const MAX_API_CACHE_AGE = 1000 * 60 * 5;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).then(() => {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => {
            return name.startsWith('scan2tray-') && name !== CACHE_NAME && name !== API_CACHE_NAME;
          })
          .map((name) => {
            return caches.delete(name);
          })
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') {
    return;
  }

  if (url.origin !== location.origin && !url.hostname.includes('supabase')) {
    return;
  }

  if (url.pathname.startsWith('/functions/')) {
    return;
  }

  if (url.pathname.includes('/auth/')) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        const cachedTime = new Date(cachedResponse.headers.get('sw-cached-time') || 0).getTime();
        const now = Date.now();

        if (now - cachedTime < MAX_API_CACHE_AGE) {
          return cachedResponse;
        }
      }

      return fetch(request).then((response) => {
        if (!response || response.status !== 200 || response.type === 'error') {
          return response;
        }

        const shouldCache =
          STATIC_ASSETS.includes(url.pathname) ||
          url.pathname.match(/\.(js|css|png|jpg|jpeg|svg|gif|woff|woff2)$/);

        if (shouldCache && response.type === 'basic') {
          const responseToCache = response.clone();
          const headers = new Headers(responseToCache.headers);
          headers.append('sw-cached-time', new Date().toISOString());

          responseToCache.blob().then((blob) => {
            const newResponse = new Response(blob, {
              status: responseToCache.status,
              statusText: responseToCache.statusText,
              headers: headers
            });

            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, newResponse);
            });
          });
        }

        return response;
      }).catch(() => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return new Response('Offline', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: new Headers({
            'Content-Type': 'text/plain'
          })
        });
      });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
