import { describe, expect, it } from 'vitest';
import { DEV_USERS } from '@/lib/auth/dev-users';
import { catalogStatements, trekId } from '../../supabase/seed/catalog.mts';
import { users } from '../../supabase/seed/data/catalog.mts';
import { treks } from '../../supabase/seed/data/treks.mts';
import { lit, nextOccurrence, seedId } from '../../supabase/seed/lib.mts';

describe('seed helpers', () => {
  it('derives stable v4-shaped ids', () => {
    expect(seedId('trek:kedarkantha')).toBe(seedId('trek:kedarkantha'));
    expect(seedId('trek:kedarkantha')).not.toBe(seedId('trek:brahmatal'));
    expect(seedId('x')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('escapes SQL string literals', () => {
    expect(lit("Hemkund's lake")).toBe("'Hemkund''s lake'");
    expect(lit(null)).toBe('null');
    expect(lit(false)).toBe('false');
  });

  it('finds the next future occurrence of a date', () => {
    const base = new Date('2026-12-12T00:00:00Z');
    expect(nextOccurrence(base, 6, 14)).toBe('2027-06-14');
    expect(nextOccurrence(base, 12, 20)).toBe('2026-12-20');
  });
});

describe('seed data', () => {
  it('keeps the dev login list in sync with seeded users', () => {
    expect(DEV_USERS.map((u) => [u.key, u.email])).toEqual(users.map((u) => [u.key, u.email]));
  });

  it('has 13 treks whose itineraries respect their stated max altitude', () => {
    expect(treks).toHaveLength(13);
    for (const trek of treks) {
      const highestCamp = Math.max(...trek.days.flatMap((d) => [d.from, d.to]));
      expect(highestCamp, trek.slug).toBeLessThanOrEqual(trek.maxAltitudeM);
      expect(new Set(trek.bestMonths).size, trek.slug).toBe(trek.bestMonths.length);
    }
  });

  it('seeds unverified treks for development but keeps them out of the production catalog', () => {
    expect(catalogStatements({ sample: true }).join('\n')).toContain("'buran-ghati'");
    const production = catalogStatements({ sample: false }).join('\n');
    expect(production).not.toContain("'buran-ghati'");
    expect(production).not.toContain(trekId('buran-ghati'));
    expect(production).toContain("'kedarkantha'");
  });
});
