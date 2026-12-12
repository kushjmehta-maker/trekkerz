import { cacheLife, cacheTag } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/public';

export interface TrekCard {
  id: string;
  slug: string;
  name: string;
  summary: string;
  difficulty: number;
  maxAltitudeM: number | null;
  durationDays: number | null;
  bestMonths: number[];
  isSample: boolean;
  regionName: string;
  /** Cheapest open batch, if any. */
  fromPrice: { amountMinor: number; currency: string } | null;
}

/** Published treks with their cheapest open batch. Cached and shared by all visitors. */
export async function getTrekCards(): Promise<TrekCard[]> {
  'use cache';
  cacheLife('hours');
  cacheTag('treks', 'batches');

  const supabase = createPublicClient();
  const [treks, batches] = await Promise.all([
    supabase
      .from('treks')
      .select('id, slug, name, summary, difficulty, max_altitude_m, duration_days, best_months, is_sample, regions(name)')
      .eq('status', 'published')
      .order('difficulty')
      .order('name'),
    supabase.from('batches').select('trek_id, price_minor, currency').eq('status', 'open'),
  ]);
  if (treks.error) throw new Error(`Loading treks failed: ${treks.error.message}`);
  if (batches.error) throw new Error(`Loading batches failed: ${batches.error.message}`);

  const cheapest = new Map<string, { amountMinor: number; currency: string }>();
  for (const b of batches.data) {
    const current = cheapest.get(b.trek_id);
    if (!current || (current.currency === b.currency && b.price_minor < current.amountMinor)) {
      cheapest.set(b.trek_id, { amountMinor: b.price_minor, currency: b.currency });
    }
  }

  return treks.data.map((trek) => ({
    id: trek.id,
    slug: trek.slug,
    name: trek.name,
    summary: trek.summary,
    difficulty: trek.difficulty,
    maxAltitudeM: trek.max_altitude_m,
    durationDays: trek.duration_days,
    bestMonths: trek.best_months,
    isSample: trek.is_sample,
    regionName: trek.regions?.name ?? '',
    fromPrice: cheapest.get(trek.id) ?? null,
  }));
}
