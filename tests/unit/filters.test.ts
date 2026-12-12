import { describe, expect, it } from 'vitest';
import { filterTreks, filtersToSearchParams, parseTrekFilters } from '@/lib/treks/filters';
import { trek } from './trek-fixtures';

const treks = [
  trek({ slug: 'kedarkantha', difficulty: 2, maxAltitudeM: 3810, durationDays: 6, bestMonths: [12, 1, 2, 3, 4], fromPrice: { amountMinor: 950_000, currency: 'INR' } }),
  trek({ slug: 'hampta-pass', difficulty: 3, maxAltitudeM: 4270, durationDays: 5, bestMonths: [6, 7, 8, 9, 10], regionSlug: 'himachal-pradesh', fromPrice: { amountMinor: 1_450_000, currency: 'INR' } }),
  trek({ slug: 'pin-parvati', difficulty: 5, maxAltitudeM: 5319, durationDays: 11, bestMonths: [7, 8, 9], regionSlug: 'himachal-pradesh' }),
];
const slugs = (list: typeof treks) => list.map((t) => t.slug);

describe('parseTrekFilters', () => {
  it('reads valid params and maps URL names to filter names', () => {
    expect(parseTrekFilters({ q: ' pass ', region: 'himachal-pradesh', month: '7', difficulty: '3', days: '5', alt: '4500', budget: '15000' })).toEqual({
      q: 'pass',
      region: 'himachal-pradesh',
      month: 7,
      difficulty: 3,
      maxDays: 5,
      maxAltitude: 4500,
      budget: 15000,
    });
  });

  it('drops invalid, empty and out-of-range values instead of failing', () => {
    expect(parseTrekFilters({ q: '', region: 'Bad Region!', month: '13', difficulty: 'hard', days: '', budget: '-5' })).toEqual({});
  });

  it('uses the first value of repeated params and round-trips to a query string', () => {
    const filters = parseTrekFilters({ month: ['1', '7'] });
    expect(filters).toEqual({ month: 1 });
    expect(filtersToSearchParams({ month: 1, maxDays: 5 }).toString()).toBe('month=1&days=5');
  });
});

describe('filterTreks', () => {
  it('filters by month and difficulty (definition of done, flow 1)', () => {
    expect(slugs(filterTreks(treks, { month: 1, difficulty: 2 }))).toEqual(['kedarkantha']);
    expect(slugs(filterTreks(treks, { month: 8 }))).toEqual(['hampta-pass', 'pin-parvati']);
  });

  it('filters by region, duration and altitude', () => {
    expect(slugs(filterTreks(treks, { region: 'himachal-pradesh', maxDays: 7 }))).toEqual(['hampta-pass']);
    expect(slugs(filterTreks(treks, { maxAltitude: 4000 }))).toEqual(['kedarkantha']);
  });

  it('matches budget against the cheapest upcoming batch and hides treks without one', () => {
    expect(slugs(filterTreks(treks, { budget: 10000 }))).toEqual(['kedarkantha']);
    expect(slugs(filterTreks(treks, { budget: 14500 }))).toEqual(['kedarkantha', 'hampta-pass']);
  });

  it('restricts to full-text matches when there is a query', () => {
    expect(slugs(filterTreks(treks, { q: 'pass' }, new Set(['hampta-pass', 'pin-parvati'])))).toEqual(['hampta-pass', 'pin-parvati']);
    expect(filterTreks(treks, { q: 'nothing' }, new Set())).toEqual([]);
  });
});
