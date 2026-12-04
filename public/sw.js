const CACHE_STATIC = 'goloso-pigdata-static-v10';

const ARCHIVOS_ESTATICOS = [
  '/',
  '/index.html',
  '/dashboard.html',
  '/celular.html',
  '/css/style.css?v=10',
  '/js/store.js?v=10',
  '/js/login.js?v=10',
  '/js/app.js?v=10',
  '/manifest.json',
  '/img/icon-192.png',
  '/img/icon-512.png'
];

// 1. Instalación: guarda en caché local pantallas, estilos, scripts y manifest
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_STATIC).then((cache) => cache.addAll(ARCHIVOS_ESTATICOS))
  );
  self.skipWaiting();
});

// 2. Activación: limpia cachés de versiones anteriores
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_STATIC)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// 3. Estrategia Stale-While-Revalidate para archivos estáticos del mismo origen
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      const fetchPromise = fetch(req)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const clone = networkResponse.clone();
            caches.open(CACHE_STATIC).then((cache) => cache.put(req, clone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
