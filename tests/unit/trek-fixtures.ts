import type { TrekSummary } from '@/lib/treks/types';

export function trek(overrides: Partial<TrekSummary> & Pick<TrekSummary, 'slug'>): TrekSummary {
  return {
    id: overrides.slug,
    name: overrides.slug,
    summary: '',
    difficulty: 2,
    maxAltitudeM: 3800,
    durationDays: 6,
    distanceKm: 20,
    bestMonths: [12, 1, 2],
    isSample: true,
    regionName: 'Uttarakhand',
    regionSlug: 'uttarakhand',
    updatedAt: '2026-12-01T00:00:00Z',
    fromPrice: null,
    upcomingBatches: 0,
    ...overrides,
  };
}
