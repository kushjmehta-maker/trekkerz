'use client';

import { useSyncExternalStore } from 'react';

const noop = () => () => {};

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** True when the reader asked the system for less motion. False during server rendering. */
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );
}

/** True when the browser asks to reduce data use. False during server rendering. */
export function useSaveData() {
  return useSyncExternalStore(
    noop,
    () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true,
    () => false,
  );
}

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
}

/** The element currently shown full screen, if any. */
export function useFullscreenElement() {
  return useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement,
    () => null,
  );
}

export function useFullscreenEnabled() {
  return useSyncExternalStore(noop, () => document.fullscreenEnabled === true, () => false);
}

/** False in server HTML and during hydration, true afterwards. */
export function useIsClient() {
  return useSyncExternalStore(noop, () => true, () => false);
}
