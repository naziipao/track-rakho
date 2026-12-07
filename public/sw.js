// Track Rakho service worker
// Keeps a copy of the app's files on the device so the app opens with no internet.
// - The page itself: try the internet first (max 4 seconds), otherwise use the saved copy.
// - Scripts, styles, fonts, icons: use the saved copy (these files never change once built).
// - Supabase and /api requests are NOT touched here; they always go to the internet.

const VERSION = 'v2';
const PAGE_CACHE = `trackrakho-page-${VERSION}`;
const ASSET_CACHE = `trackrakho-assets-${VERSION}`;
const START_URL = '/';
const NETWORK_TIMEOUT_MS = 4000;
const EXTRA_FILES = [
  '/logo.svg?v=3',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
];

// Find every /_next/static file the page links to (scripts, CSS, fonts)
function findAssetUrls(html) {
  const urls = new Set(EXTRA_FILES);
  for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) {
    urls.add(match[1].replace(/&amp;/g, '&'));
  }
  return urls;
}

// Save the page + all its files, and throw away files from older versions
async function savePageAndAssets(response) {
  const html = await response.clone().text();
  const pageCache = await caches.open(PAGE_CACHE);
  await pageCache.put(START_URL, response);

  const urls = findAssetUrls(html);
  const assetCache = await caches.open(ASSET_CACHE);

  // add anything we don't have yet
  await Promise.all(
    [...urls].map(async (url) => {
      if (!(await assetCache.match(url))) {
        await assetCache.add(url).catch(() => {});
      }
    })
  );

  // remove built files the new page doesn't use anymore (old deployments)
  const saved = await assetCache.keys();
  await Promise.all(
    saved.map((req) => {
      const path = new URL(req.url).pathname;
      const full = path + new URL(req.url).search;
      if (path.startsWith('/_next/static/') && !urls.has(path) && !urls.has(full)) {
        return assetCache.delete(req);
      }
      return null;
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const res = await fetch(START_URL, { cache: 'no-store' });
        if (res.ok) await savePageAndAssets(res);
      } catch {
        // offline during install: we'll fill the cache on the next visit
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = [PAGE_CACHE, ASSET_CACHE];
      const names = await caches.keys();
      await Promise.all(names.filter((n) => !keep.includes(n)).map((n) => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

// Page: internet first (with a time limit), saved copy as backup
async function handlePage(event) {
  const network = fetch(event.request)
    .then((res) => {
      if (res.ok && res.headers.get('content-type')?.includes('text/html')) {
        event.waitUntil(savePageAndAssets(res.clone()).catch(() => {}));
      }
      return res;
    })
    .catch(() => null);

  const timeout = new Promise((resolve) => setTimeout(() => resolve('timeout'), NETWORK_TIMEOUT_MS));
  const first = await Promise.race([network, timeout]);

  if (first && first !== 'timeout') return first;

  const cached = await caches.match(START_URL, { cacheName: PAGE_CACHE });
  if (cached) return cached;

  // nothing saved yet: keep waiting for the network
  const late = await network;
  return late || new Response('You are offline and the app has not been saved yet.', { status: 503 });
}

// Built files: saved copy first, otherwise download and save
async function handleAsset(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    return new Response('', { status: 504 });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase etc. go straight to the internet
  if (url.pathname.startsWith('/api/')) return; // API calls always go to the internet

  if (request.mode === 'navigate') {
    event.respondWith(handlePage(event));
    return;
  }

  if (
    url.pathname.startsWith('/_next/static/') ||
    /\.(svg|png|ico|webmanifest|woff2?)$/.test(url.pathname)
  ) {
    event.respondWith(handleAsset(request));
  }
});
