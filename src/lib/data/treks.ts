import { cacheLife, cacheTag } from 'next/cache';
import { z } from 'zod';
import { supabaseUrl } from '@/lib/env';
import type { Money } from '@/lib/money';
import { createPublicClient } from '@/lib/supabase/public';
import { coordsFromGeoJson, profileFromDays, profileFromTrack, simplifyLine } from '@/lib/treks/profile';
import type { EmergencyInfo, Position, TrekDetail, TrekSummary } from '@/lib/treks/types';
import { tags } from './tags';

const MAP_MAX_POINTS = 500;

const emergencySchema = z
  .object({
    numbers: z.array(z.object({ label: z.string(), number: z.string() })).catch([]),
    note: z.string().catch(''),
  })
  .catch({ numbers: [], note: '' });

const lngLatSchema = z.tuple([z.number(), z.number()]).nullable().catch(null);

type Supabase = ReturnType<typeof createPublicClient>;

interface SummaryRow {
  id: string;
  slug: string;
  name: string;
  summary: string;
  difficulty: number;
  max_altitude_m: number | null;
  duration_days: number | null;
  distance_km: number | null;
  best_months: number[];
  is_sample: boolean;
  updated_at: string;
  regions: { name: string; slug: string } | null;
  trek_days?: Array<{ day_number: number; start_alt_m: number | null; end_alt_m: number | null }>;
}

/** Camp-to-camp altitudes: where day 1 starts, then where each day ends. */
function ridgeFromDays(days: SummaryRow['trek_days']): number[] | null {
  if (!days?.length) return null;
  const sorted = [...days].sort((a, b) => a.day_number - b.day_number);
  const alts = [sorted[0].start_alt_m, ...sorted.map((d) => d.end_alt_m)].filter((a): a is number => a != null);
  return alts.length >= 2 ? alts : null;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Cheapest open, not-yet-started batch with seats per trek, plus how many such batches exist. */
async function upcomingPrices(supabase: Supabase, trekIds?: string[]) {
  let query = supabase
    .from('batches')
    .select('trek_id, price_minor, currency, operators!inner(listed)')
    .eq('operators.listed', true)
    .eq('status', 'open')
    .gt('seats_left', 0)
    .gte('start_date', today())
    .order('price_minor');
  if (trekIds) query = query.in('trek_id', trekIds);
  const { data, error } = await query;
  if (error) throw new Error(`Loading batches failed: ${error.message}`);

  const byTrek = new Map<string, { fromPrice: Money; count: number }>();
  for (const b of data) {
    const entry = byTrek.get(b.trek_id);
    if (entry) entry.count += 1;
    else byTrek.set(b.trek_id, { fromPrice: { amountMinor: b.price_minor, currency: b.currency }, count: 1 });
  }
  return byTrek;
}

function toSummary(row: SummaryRow, prices: Map<string, { fromPrice: Money; count: number }>): TrekSummary {
  const price = prices.get(row.id);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    difficulty: row.difficulty,
    maxAltitudeM: row.max_altitude_m,
    durationDays: row.duration_days,
    distanceKm: row.distance_km,
    bestMonths: row.best_months,
    isSample: row.is_sample,
    regionName: row.regions?.name ?? '',
    regionSlug: row.regions?.slug ?? '',
    updatedAt: row.updated_at,
    fromPrice: price?.fromPrice ?? null,
    upcomingBatches: price?.count ?? 0,
    ridge: ridgeFromDays(row.trek_days),
  };
}

const SUMMARY_COLUMNS =
  'id, slug, name, summary, difficulty, max_altitude_m, duration_days, distance_km, best_months, is_sample, updated_at';

/** All published treks, easiest first. Cached and shared by every visitor. */
export async function getTrekSummaries(): Promise<TrekSummary[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(tags.treks, tags.batches, tags.operators);

  const supabase = createPublicClient();
  const [treks, prices] = await Promise.all([
    supabase
      .from('treks')
      .select(`${SUMMARY_COLUMNS}, regions(name, slug), trek_days(day_number, start_alt_m, end_alt_m)`)
      .eq('status', 'published')
      .order('difficulty')
      .order('name'),
    upcomingPrices(supabase),
  ]);
  if (treks.error) throw new Error(`Loading treks failed: ${treks.error.message}`);
  return treks.data.map((row) => toSummary(row, prices));
}

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Ids of published treks matching a search: full-text on name and summary, or a partial name match. */
export async function searchTrekIds(query: string): Promise<string[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(tags.treks);

  const supabase = createPublicClient();
  const [fts, partial] = await Promise.all([
    supabase
      .from('treks')
      .select('id')
      .eq('status', 'published')
      .textSearch('search', query, { type: 'websearch', config: 'english' }),
    supabase.from('treks').select('id').eq('status', 'published').ilike('name', `%${escapeLike(query)}%`),
  ]);
  if (fts.error) throw new Error(`Trek search failed: ${fts.error.message}`);
  if (partial.error) throw new Error(`Trek search failed: ${partial.error.message}`);
  return [...new Set([...fts.data, ...partial.data].map((r) => r.id))];
}

/** Full trek page data, or null when there is no published trek with this slug. */
export async function getTrekDetail(slug: string): Promise<TrekDetail | null> {
  'use cache';
  cacheLife('hours');
  cacheTag(tags.treks, tags.trek(slug), tags.batches, tags.operators);

  const supabase = createPublicClient();
  const { data: row, error } = await supabase
    .from('treks')
    .select(
      `${SUMMARY_COLUMNS}, start_point_name, start_lnglat, route_geojson, permits_text, access_text,
       medical_help_text, network_text, safety_notes,
       regions(name, slug, emergency_info),
       trek_days(day_number, title, distance_km, start_alt_m, end_alt_m, description),
       trek_gear(required, note, gear_items(name, category)),
       gpx_tracks(storage_path, geojson, verified, created_at)`,
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw new Error(`Loading trek ${slug} failed: ${error.message}`);
  if (!row) return null;

  const prices = await upcomingPrices(supabase, [row.id]);
  const summary = toSummary(row, prices);

  const days = row.trek_days
    .map((d) => ({
      dayNumber: d.day_number,
      title: d.title,
      distanceKm: d.distance_km,
      startAltM: d.start_alt_m,
      endAltM: d.end_alt_m,
      description: d.description,
    }))
    .sort((a, b) => a.dayNumber - b.dayNumber);

  const gpx = row.gpx_tracks
    .filter((g) => g.verified)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const trackCoords = gpx ? coordsFromGeoJson(gpx.geojson) : [];
  const routeCoords = coordsFromGeoJson(row.route_geojson);
  const round = (c: Position) => [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5];
  const [line, lineSource] =
    trackCoords.length >= 2
      ? [simplifyLine(trackCoords, MAP_MAX_POINTS).map(round), 'track' as const]
      : routeCoords.length >= 2
        ? [simplifyLine(routeCoords, MAP_MAX_POINTS).map(round), 'route' as const]
        : [null, null];

  const emergency: EmergencyInfo = emergencySchema.parse(row.regions?.emergency_info);

  return {
    ...summary,
    startPointName: row.start_point_name,
    startLngLat: lngLatSchema.parse(row.start_lnglat),
    permitsText: row.permits_text,
    accessText: row.access_text,
    medicalHelpText: row.medical_help_text,
    networkText: row.network_text,
    safetyNotes: row.safety_notes,
    region: { name: row.regions?.name ?? '', slug: row.regions?.slug ?? '', emergency },
    days,
    gear: row.trek_gear
      .filter((g) => g.gear_items)
      .map((g) => ({ name: g.gear_items!.name, category: g.gear_items!.category, required: g.required, note: g.note }))
      .sort((a, b) => Number(b.required) - Number(a.required) || a.name.localeCompare(b.name)),
    line,
    lineSource,
    profile: profileFromTrack(trackCoords) ?? profileFromDays(days),
    gpxDownloadUrl: gpx ? `${supabaseUrl()}/storage/v1/object/public/gpx/${gpx.storage_path}` : null,
  };
}

export interface RegionSummary {
  id: string;
  slug: string;
  name: string;
  countryCode: string;
  emergency: EmergencyInfo;
}

export async function getRegions(): Promise<RegionSummary[]> {
  'use cache';
  cacheLife('days');
  cacheTag(tags.regions);

  const { data, error } = await createPublicClient()
    .from('regions')
    .select('id, slug, name, country_code, emergency_info')
    .order('name');
  if (error) throw new Error(`Loading regions failed: ${error.message}`);
  return data.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    countryCode: r.country_code,
    emergency: emergencySchema.parse(r.emergency_info),
  }));
}
