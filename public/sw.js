/*
 * Trekkerz service worker: offline copies of treks the trekker chose to save.
 *
 * - trekkerz-saved: saved trek pages, their GPX files and the build assets they loaded. Written by
 *   the page (src/lib/offline/save.ts), never expired on deploy, so a saved copy keeps working.
 * - trekkerz-shell-vN: the /offline fallback page and its assets, refreshed when VERSION changes.
 *
 * Cache names must match src/lib/offline/constants.ts.
 */
const SAVED_CACHE = 'trekkerz-saved';
const SHELL_CACHE = 'trekkerz-shell-v1';
const OFFLINE_URL = '/offline';
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL_CACHE);
      const response = await fetch(OFFLINE_URL, { cache: 'reload' });
      if (response.ok) {
        const html = await response.clone().text();
        await shell.put(OFFLINE_URL, response);
        const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
        await Promise.allSettled(assets.map((asset) => shell.add(asset)));
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => name.startsWith('trekkerz-shell-') && name !== SHELL_CACHE).map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

function isBuildAsset(url) {
  return url.origin === self.location.origin && (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/vendor/'));
}

function isSavedFile(url) {
  return url.pathname.includes('/storage/v1/object/public/gpx/');
}

/** Network first; when a saved copy exists, give the network a few seconds before using it. */
async function navigate(request) {
  const saved = await caches.open(SAVED_CACHE).then((cache) => cache.match(request, { ignoreSearch: true }));
  const network = fetch(request);
  // The race below may settle first; keep a late network failure from surfacing as unhandled.
  network.catch(() => {});
  if (!saved) {
    try {
      return await network;
    } catch {
      return (await caches.match(OFFLINE_URL)) || Response.error();
    }
  }
  const timeout = new Promise((resolve) => setTimeout(() => resolve(saved), NETWORK_TIMEOUT_MS));
  try {
    return await Promise.race([network, timeout]);
  } catch {
    return saved;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(navigate(request));
    return;
  }
  if (isBuildAsset(url)) {
    // Hashed build files never change, so any cached copy is correct.
    event.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request)));
    return;
  }
  if (isSavedFile(url)) {
    event.respondWith(
      fetch(request).catch(async () => (await caches.open(SAVED_CACHE).then((cache) => cache.match(request.url))) || Response.error()),
    );
  }
});
