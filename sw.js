/**
 * Service Worker: остров открывается и работает без интернета.
 * Стратегия: при установке кладём оболочку приложения в кэш,
 * страница и код идут из сети (кэш на случай офлайна), картинки и шрифты из кэша.
 * При изменении файлов достаточно поднять версию CACHE.
 */
const CACHE = 'ostrov-v5';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/data.js',
  './js/app.js',
  './js/icons.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/apple-touch-icon-v2.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './fonts/caveat-cyr.woff2',
  './fonts/caveat-lat.woff2',
  ...['island', 'house', 'house2', 'tree', 'bench', 'lamp', 'pond', 'flowers', 'sprout', 'lighthouse', 'swing', 'balloon', 'sign', 'bottle', 'cloud', 'bird', 'butterfly', 'mushrooms', 'cat', 'mailbox', 'moon', 'stones'].map((n) => './img/' + n + '.webp'),
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Удаляем кэши старых версий
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const url = new URL(request.url);
  // Код и страница: сначала сеть, чтобы обновления приходили сразу. Без интернета берём из кэша.
  const fresh = request.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached || cache.match('./index.html'));
      return fresh ? network : cached || network;
    })
  );
});
