// Service Worker — Auto Servicios El Rubio
// Estrategia: Cache First para assets estáticos, Network First para el HTML.
// Los datos del negocio viven en localStorage, así que funcionan sin conexión.

const CACHE_NAME = 'rubio-v1';

const PRECACHE = [
  '/',
  '/src/style.css',
  '/src/main.js',
  '/src/db.js',
  '/src/nav.js',
  '/src/toast.js',
  '/src/modal.js',
  '/src/modules/resumen.js',
  '/src/modules/caja.js',
  '/src/modules/gomeria.js',
  '/src/modules/repuestos.js',
  '/src/modules/taller.js',
  '/src/modules/grua.js',
  '/src/modules/clientes.js',
  '/src/modules/reportes.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  // Solo manejar peticiones GET al mismo origen
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;

  e.respondWith(
    caches.match(e.request).then((cached) => {
      const networkFetch = fetch(e.request).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        }
        return res;
      }).catch(() => cached);

      // HTML: network first (para actualizaciones), fallback a cache
      if (e.request.headers.get('accept')?.includes('text/html')) {
        return networkFetch;
      }
      // Assets JS/CSS: cache first
      return cached || networkFetch;
    })
  );
});
