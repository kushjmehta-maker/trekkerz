'use client';

import { useSyncExternalStore } from 'react';
import { SAVED_INDEX_KEY } from '@/lib/offline/constants';
import { readSavedTreks, type SavedTrek } from '@/lib/offline/save';

const EMPTY: SavedTrek[] = [];
let cachedRaw: string | null = null;
let cachedValue: SavedTrek[] = EMPTY;

function subscribe(onChange: () => void) {
  const handler = (event: StorageEvent) => {
    if (event.key === null || event.key === SAVED_INDEX_KEY) onChange();
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

/** Saved treks from localStorage; a stable reference until the list changes. Empty on the server. */
function snapshot(): SavedTrek[] {
  const raw = localStorage.getItem(SAVED_INDEX_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = readSavedTreks();
  }
  return cachedValue;
}

export function useSavedTreks(): SavedTrek[] {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
