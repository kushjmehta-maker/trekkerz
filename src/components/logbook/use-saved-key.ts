'use client';

import { useState } from 'react';

/**
 * A key that changes only when a save succeeds. Error states do not carry `savedAt`, so using it
 * directly would remount (and clear) the form after a failed submit that followed a good one.
 */
export function useSavedKey(savedAt: number | undefined): number {
  const [key, setKey] = useState(0);
  if (savedAt !== undefined && savedAt !== key) setKey(savedAt);
  return savedAt ?? key;
}
