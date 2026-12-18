// Service worker for the installed app.
//
// - Pages: from the network, so a new deploy shows at once. The saved copy is used
//   when the device is offline, or when the network takes too long.
// - Built files (/assets/, named by content hash) and icons: from the cache.
// - The API is never cached: entries, balances and draws always come from the server.

const CACHE = 'pbts-v2';
const MAX_ASSETS = 40;
const SLOW_MS = 5000;

const isHtml = (res) => (res.headers.get('content-type') || '').includes('text/html');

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

// Keeps a page only together with the files it needs: a copy that cannot start is
// worse offline than the previous one.
const keepPage = async (res) => {
  const html = await res.clone().text();
  const files = [...new Set(html.match(/\/(?:assets|icons)\/[^"']+/g) || [])];
  const got = await Promise.all(files.map((f) => asset(new Request(f))));
  if (got.some((r) => !r.ok || isHtml(r))) throw new Error('A file of the page is missing');
  await (await caches.open(CACHE)).put('/', res);
};

self.addEventListener('install', (event) => {
  // The first visit already makes the app work offline.
  event.waitUntil(fetch('/', { cache: 'no-store' }).then(keepPage).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

const page = async (event) => {
  const network = fetch(event.request).then((res) => {
    if (res.ok && isHtml(res)) event.waitUntil(keepPage(res.clone()).catch(() => {}));
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  const saved = await (await caches.open(CACHE)).match('/');
  if (!saved) return network;
  const tooSlow = new Promise((resolve) => { setTimeout(() => resolve(saved), SLOW_MS); });
  return Promise.race([network.catch(() => saved), tooSlow]);
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(event));
  else if (/^\/(assets|icons)\//.test(url.pathname)) event.respondWith(asset(request));
});
