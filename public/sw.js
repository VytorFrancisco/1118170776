/* FocoEdital — service worker artesanal (app shell em cache, navegação offline). */
const CACHE = 'focoedital-v1';
const ESTATICOS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(ESTATICOS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: rede primeiro, fallback para o shell cachedor (app offline).
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put('/index-shell', copia)).catch(() => undefined);
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (
            (await cache.match('/index-shell')) ||
            (await cache.match('/')) ||
            new Response('FocoEdital offline', { headers: { 'Content-Type': 'text/plain' } })
          );
        }),
    );
    return;
  }

  // Assets: cache primeiro com revalidação em segundo plano.
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const emCache = await cache.match(req);
      const rede = fetch(req)
        .then((res) => {
          if (res && res.status === 200) cache.put(req, res.clone()).catch(() => undefined);
          return res;
        })
        .catch(() => emCache);
      return emCache || rede;
    }),
  );
});
