import { describe, expect, it } from 'vitest';
import { compareHighlights, comparePairSlug, parseComparePair, relatedTreks, suggestedComparePairs } from '@/lib/treks/compare';
import { isIndexable, serializeJsonLd } from '@/lib/treks/seo';
import { trek } from './trek-fixtures';

describe('compare pair URLs', () => {
  it('orders slugs alphabetically and parses them back', () => {
    expect(comparePairSlug('kedarkantha', 'brahmatal')).toBe('brahmatal-vs-kedarkantha');
    expect(parseComparePair('kedarkantha-vs-brahmatal')).toEqual({
      a: 'kedarkantha',
      b: 'brahmatal',
      canonical: 'brahmatal-vs-kedarkantha',
    });
    expect(parseComparePair('hampta-pass-vs-bhrigu-lake')?.canonical).toBe('bhrigu-lake-vs-hampta-pass');
  });

  it.each(['kedarkantha', 'a-vs-b-vs-c', 'kedarkantha-vs-kedarkantha', 'Bad-vs-slug', '-vs-x'])('rejects %s', (pair) => {
    expect(parseComparePair(pair)).toBeNull();
  });
});

describe('relatedTreks', () => {
  const kedarkantha = trek({ slug: 'kedarkantha', name: 'Kedarkantha' });
  const brahmatal = trek({ slug: 'brahmatal', name: 'Brahmatal', maxAltitudeM: 3734 });
  const kareri = trek({ slug: 'kareri', name: 'Kareri', regionSlug: 'himachal-pradesh', difficulty: 1, maxAltitudeM: 2934, bestMonths: [4, 5] });
  const pinParvati = trek({ slug: 'pin-parvati', name: 'Pin Parvati', regionSlug: 'himachal-pradesh', difficulty: 5, maxAltitudeM: 5319, bestMonths: [8] });
  const all = [kedarkantha, brahmatal, kareri, pinParvati];

  it('prefers same region, difficulty and season, and never includes the trek itself', () => {
    const related = relatedTreks(kedarkantha, all, 2);
    expect(related.map((t) => t.slug)).toEqual(['brahmatal', 'kareri']);
  });

  it('suggests each pair once, in canonical form', () => {
    const pairs = suggestedComparePairs([kedarkantha, brahmatal], 3);
    expect(pairs).toEqual(['brahmatal-vs-kedarkantha']);
  });
});

describe('compareHighlights', () => {
  it('explains differences in plain language', () => {
    const a = trek({ slug: 'a', name: 'Kedarkantha', maxAltitudeM: 3810, difficulty: 2, durationDays: 6, bestMonths: [12, 1, 2], fromPrice: { amountMinor: 950_000, currency: 'INR' } });
    const b = trek({ slug: 'b', name: 'Hampta Pass', maxAltitudeM: 4270, difficulty: 3, durationDays: 5, bestMonths: [6, 7], regionName: 'Himachal Pradesh', regionSlug: 'himachal-pradesh', fromPrice: { amountMinor: 1_450_000, currency: 'INR' } });
    expect(compareHighlights(a, b)).toEqual([
      'Hampta Pass goes higher: 4,270 m vs 3,810 m.',
      'Hampta Pass is graded harder (Moderate vs Easy to moderate).',
      'Hampta Pass is shorter: 5 days vs 6 days.',
      'Their seasons do not overlap: Kedarkantha is best in Dec, Jan, Feb; Hampta Pass in Jun, Jul.',
      'Kedarkantha has cheaper upcoming batches (from ₹9,500 vs ₹14,500).',
      'Kedarkantha is in Uttarakhand; Hampta Pass is in Himachal Pradesh.',
    ]);
  });

  it('describes similar treks as similar', () => {
    const a = trek({ slug: 'a', maxAltitudeM: 3810 });
    const b = trek({ slug: 'b', maxAltitudeM: 3734 });
    expect(compareHighlights(a, b)).toEqual([
      'Both top out at a similar altitude (about 3,810 m).',
      'Both are graded Easy to moderate.',
      'Both take 6 days.',
      'Both are good in Dec, Jan, Feb.',
    ]);
  });
});

describe('seo', () => {
  it('escapes "<" so JSON-LD cannot close its script tag', () => {
    const json = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(json).not.toContain('<');
    expect(JSON.parse(json).name).toBe('</script><script>alert(1)</script>');
  });

  it('keeps sample treks out of search engines', () => {
    expect(isIndexable({ isSample: true })).toBe(false);
    expect(isIndexable({ isSample: false })).toBe(true);
  });
});
