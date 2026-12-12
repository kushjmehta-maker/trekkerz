// Dependency-free so src/proxy.ts can use it without pulling in i18n or formatting code.
const SEPARATOR = '-vs-';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Canonical compare URL segment: slugs in alphabetical order, e.g. "brahmatal-vs-kedarkantha". */
export function comparePairSlug(a: string, b: string): string {
  return [a, b].sort().join(SEPARATOR);
}

/** Parse "a-vs-b". Returns null for malformed pairs or a trek compared with itself. */
export function parseComparePair(pair: string): { a: string; b: string; canonical: string } | null {
  const parts = pair.split(SEPARATOR);
  if (parts.length !== 2) return null;
  const [a, b] = parts;
  if (!SLUG.test(a) || !SLUG.test(b) || a === b) return null;
  return { a, b, canonical: comparePairSlug(a, b) };
}
