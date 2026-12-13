/** Trek features a trekker can ask for in the quiz. */
export const PREFERENCES = ['lakes', 'meadows', 'snow', 'passes', 'summits', 'forests', 'villages', 'flowers'] as const;
export type Preference = (typeof PREFERENCES)[number];

const PATTERNS: Record<Preference, RegExp> = {
  lakes: /\blakes?\b|\bkund\b|tal\b|\btarn/,
  meadows: /meadow|bugyal|\bthach/,
  snow: /\bsnow|winter|frozen|glacia/,
  passes: /\bpass\b|crossing|crossover/,
  summits: /\bsummit|\bpeak\b|\btop\b/,
  forests: /forest|\boak|\bpine|deodar|rhododendron/,
  villages: /village|temple|monaster|sahib|culture/,
  flowers: /flower|bloom/,
};

/**
 * Features inferred from the trek's name and summary. Keyword matching is crude but transparent;
 * replace with curated tags on the trek table when the catalogue grows.
 */
export function trekTags(trek: { name: string; summary: string }): Set<Preference> {
  const text = `${trek.name} ${trek.summary}`.toLowerCase();
  return new Set(PREFERENCES.filter((tag) => PATTERNS[tag].test(text)));
}
