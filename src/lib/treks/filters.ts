import { z } from 'zod';
import { toMinor } from '@/lib/money';
import type { TrekSummary } from './types';

export const DURATION_OPTIONS = [3, 5, 7, 10] as const;
export const ALTITUDE_OPTIONS = [3500, 4000, 4500, 5000] as const;
/** Budget options in INR (major units). */
export const BUDGET_OPTIONS = [8000, 10000, 12500, 15000, 20000] as const;
export const BUDGET_CURRENCY = 'INR';

export interface TrekFilters {
  q?: string;
  region?: string;
  month?: number;
  difficulty?: number;
  maxDays?: number;
  maxAltitude?: number;
  /** Maximum batch price in BUDGET_CURRENCY major units. */
  budget?: number;
}

type SearchParams = Record<string, string | string[] | undefined>;

const optionalInt = (min: number, max: number) =>
  z.coerce.number().int().min(min).max(max).optional().catch(undefined);

const schema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .transform((v) => v || undefined)
    .optional()
    .catch(undefined),
  region: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .optional()
    .catch(undefined),
  month: optionalInt(1, 12),
  difficulty: optionalInt(1, 5),
  days: optionalInt(1, 60),
  alt: optionalInt(1000, 8849),
  budget: optionalInt(1, 10_000_000),
});

/** URL search params to filters. Invalid or empty values are ignored rather than rejected. */
export function parseTrekFilters(searchParams: SearchParams): TrekFilters {
  const first = (key: string) => {
    const value = searchParams[key];
    const v = Array.isArray(value) ? value[0] : value;
    return v === '' ? undefined : v;
  };
  const parsed = schema.parse({
    q: first('q'),
    region: first('region'),
    month: first('month'),
    difficulty: first('difficulty'),
    days: first('days'),
    alt: first('alt'),
    budget: first('budget'),
  });
  const filters: TrekFilters = {
    q: parsed.q,
    region: parsed.region,
    month: parsed.month,
    difficulty: parsed.difficulty,
    maxDays: parsed.days,
    maxAltitude: parsed.alt,
    budget: parsed.budget,
  };
  return Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined)) as TrekFilters;
}

export function filtersToSearchParams(filters: TrekFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.region) params.set('region', filters.region);
  if (filters.month) params.set('month', String(filters.month));
  if (filters.difficulty) params.set('difficulty', String(filters.difficulty));
  if (filters.maxDays) params.set('days', String(filters.maxDays));
  if (filters.maxAltitude) params.set('alt', String(filters.maxAltitude));
  if (filters.budget) params.set('budget', String(filters.budget));
  return params;
}

export function hasFilters(filters: TrekFilters): boolean {
  return Object.keys(filters).length > 0;
}

/**
 * Apply filters to trek summaries. `textMatches` holds ids matched by full-text search for `filters.q`.
 * Unknown values (no altitude, no duration, no upcoming batch) never match a filter on that field.
 */
export function filterTreks(treks: TrekSummary[], filters: TrekFilters, textMatches?: ReadonlySet<string>): TrekSummary[] {
  const budgetMinor = filters.budget ? toMinor(filters.budget, BUDGET_CURRENCY) : null;
  return treks.filter((trek) => {
    if (filters.q && !textMatches?.has(trek.id)) return false;
    if (filters.region && trek.regionSlug !== filters.region) return false;
    if (filters.month && !trek.bestMonths.includes(filters.month)) return false;
    if (filters.difficulty && trek.difficulty !== filters.difficulty) return false;
    if (filters.maxDays && (trek.durationDays == null || trek.durationDays > filters.maxDays)) return false;
    if (filters.maxAltitude && (trek.maxAltitudeM == null || trek.maxAltitudeM > filters.maxAltitude)) return false;
    if (budgetMinor != null) {
      const price = trek.fromPrice;
      if (!price || price.currency !== BUDGET_CURRENCY || price.amountMinor > budgetMinor) return false;
    }
    return true;
  });
}
