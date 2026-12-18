// Service worker for the installed app.
//
// - Pages: always from the network, so a new deploy shows at once. The saved copy
//   is used only when the phone is offline.
// - Built files (/assets/, named by content hash) and icons: from the cache.
// - The API is never cached: entries, balances and draws always come from the server.

const CACHE = 'pbts-v1';
const MAX_ASSETS = 40;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

const isHtml = (res) => (res.headers.get('content-type') || '').includes('text/html');

const page = async (request) => {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok && isHtml(res)) await cache.put('/', res.clone());
    return res;
  } catch (err) {
    const saved = await cache.match('/');
    if (saved) return saved;
    throw err;
  }
};

const asset = async (request) => {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  // A missing file is answered with index.html (vercel.json): never save that as a script.
  if (res.ok && !isHtml(res)) {
    await cache.put(request, res.clone());
    const keys = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith('/assets/'));
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ASSETS)).map((r) => cache.delete(r)));
  }
  return res;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (/^\/(assets|icons)\//.test(url.pathname)) event.respondWith(asset(request));
});
