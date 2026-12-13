import { SAVED_CACHE, SAVED_INDEX_KEY } from './constants';

export interface SavedTrek {
  slug: string;
  name: string;
  path: string;
  gpxUrl: string | null;
  savedAt: string;
}

export function offlineSupported(): boolean {
  return typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator && window.isSecureContext;
}

export function readSavedTreks(): SavedTrek[] {
  try {
    const value = JSON.parse(localStorage.getItem(SAVED_INDEX_KEY) ?? '[]') as unknown;
    return Array.isArray(value) ? (value as SavedTrek[]) : [];
  } catch {
    return [];
  }
}

function writeSavedTreks(treks: SavedTrek[]) {
  localStorage.setItem(SAVED_INDEX_KEY, JSON.stringify(treks));
  window.dispatchEvent(new StorageEvent('storage', { key: SAVED_INDEX_KEY }));
}

/** Build files this page has loaded (scripts, styles, fonts, map worker), so the copy renders offline. */
function loadedAssets(): string[] {
  return [
    ...new Set(
      performance
        .getEntriesByType('resource')
        .map((entry) => new URL(entry.name))
        .filter((url) => url.origin === location.origin && (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/vendor/')))
        .map((url) => url.pathname),
    ),
  ];
}

/** Stores the page, its GPX file and its build assets in Cache Storage, served by public/sw.js. */
export async function saveTrekOffline(trek: Omit<SavedTrek, 'savedAt'>): Promise<void> {
  const cache = await caches.open(SAVED_CACHE);
  const page = await fetch(trek.path, { credentials: 'same-origin', cache: 'reload' });
  if (!page.ok) throw new Error(`Could not fetch ${trek.path}`);
  await cache.put(trek.path, page);
  if (trek.gpxUrl) {
    const gpx = await fetch(trek.gpxUrl, { mode: 'cors' });
    if (gpx.ok) await cache.put(trek.gpxUrl, gpx);
  }
  await Promise.allSettled(
    loadedAssets().map(async (asset) => {
      if (!(await cache.match(asset))) await cache.add(asset);
    }),
  );
  writeSavedTreks([{ ...trek, savedAt: new Date().toISOString() }, ...readSavedTreks().filter((t) => t.slug !== trek.slug)]);
}

/** Removes the page and GPX. Shared build assets stay until every trek is removed. */
export async function removeSavedTrek(slug: string): Promise<void> {
  const remaining = readSavedTreks().filter((t) => t.slug !== slug);
  const trek = readSavedTreks().find((t) => t.slug === slug);
  if (remaining.length === 0) {
    await caches.delete(SAVED_CACHE);
  } else if (trek) {
    const cache = await caches.open(SAVED_CACHE);
    await cache.delete(trek.path);
    if (trek.gpxUrl) await cache.delete(trek.gpxUrl);
  }
  writeSavedTreks(remaining);
}
