// Reference content shared by the development seed and the production catalog load: regions with
// their emergency numbers, the trek pages (itineraries, safety notes) and the gear catalogue.
// No users, operators, departures or partners: those are development-only sample data.
import { json, lit, point, lineString, seedId, smallintArray, insert, upsert } from './lib.mts';
import { regions, treks } from './data/treks.mts';
import { gearItems } from './data/catalog.mts';

export const regionId = (slug: string) => seedId(`region:${slug}`);
export const trekId = (slug: string) => seedId(`trek:${slug}`);
export const gearId = (key: string) => seedId(`gear:${key}`);
const catalogTreks = treks.filter((t) => t.catalog !== false);

const baseGear = [
  'shoes', 'socks', 'base', 'pants', 'fleece', 'down', 'shell', 'cap', 'suncap', 'glasses',
  'headlamp', 'bottles', 'backpack', 'daypack', 'poles', 'sunscreen', 'firstaid',
];

type Trek = (typeof treks)[number];

/** The page content of a trek, without its status or sample flag. */
export function trekRow(t: Trek) {
  return {
    id: trekId(t.slug),
    region_id: regionId(t.region),
    slug: t.slug,
    name: t.name,
    summary: t.summary,
    difficulty: t.difficulty,
    max_altitude_m: t.maxAltitudeM,
    distance_km: t.distanceKm,
    duration_days: t.days.length,
    best_months: smallintArray(t.bestMonths),
    start_point: point(t.start.lat, t.start.lon),
    start_point_name: t.start.name,
    route: t.route ? lineString(t.route.map(([lat, lon]) => [lat, lon])) : null,
    permits_text: t.permits,
    access_text: t.access,
    medical_help_text: t.medical,
    network_text: t.network,
    safety_notes: t.safetyNotes ?? null,
  };
}

export function dayRows(t: Trek) {
  return t.days.map((d, i) => ({
    id: seedId(`day:${t.slug}:${i + 1}`),
    trek_id: trekId(t.slug),
    day_number: i + 1,
    title: d.title,
    distance_km: d.km,
    start_alt_m: d.from,
    end_alt_m: d.to,
    description: d.text,
  }));
}

export function gearFor(t: Trek) {
  const rows: Array<{ key: string; required: boolean; note: string | null }> = baseGear.map((key) => ({
    key,
    required: true,
    note: key === 'shell' && t.bestMonths.some((m) => m >= 7 && m <= 8) ? 'Monsoon trek: expect rain every day.' : null,
  }));
  const snowy = t.winter || t.difficulty >= 4;
  rows.push(
    { key: 'microspikes', required: snowy, note: snowy ? 'Snow and ice expected on the trail.' : 'Useful for early-season snow.' },
    { key: 'gaiters', required: snowy, note: null },
    { key: 'gloves', required: snowy || t.difficulty >= 3, note: null },
  );
  return rows;
}

export function catalogStatements({ sample }: { sample: boolean }): string[] {
  // Development gets every trek; production only the ones whose content has been checked.
  const included = sample ? treks : catalogTreks;
  const includedIds = included.map((t) => lit(trekId(t.slug))).join(', ');
  const statements: string[] = [];
  const section = (title: string, ...sql: string[]) => statements.push(`-- ${title}`, ...sql.filter(Boolean));

  section(
    'regions',
    upsert(
      'public.regions',
      regions.map((r) => ({
        id: regionId(r.slug),
        country_code: r.countryCode,
        name: r.name,
        slug: r.slug,
        default_currency: 'INR',
        emergency_info: json(r.emergency),
      })),
      'id',
    ),
  );

  section(
    'treks',
    upsert(
      'public.treks',
      included.map((t) => ({ ...trekRow(t), status: 'published', is_sample: sample })),
      'id',
    ),
    `delete from public.trek_days where trek_id in (${includedIds});`,
    insert('public.trek_days', included.flatMap(dayRows)),
  );

  section(
    'gear',
    upsert(
      'public.gear_items',
      gearItems.map((g) => ({ id: gearId(g.key), name: g.name, category: g.category })),
      'id',
    ),
    `delete from public.trek_gear where trek_id in (${includedIds});`,
    insert(
      'public.trek_gear',
      included.flatMap((t) =>
        gearFor(t).map((g) => ({ trek_id: trekId(t.slug), gear_item_id: gearId(g.key), required: g.required, note: g.note })),
      ),
    ),
  );
  return statements;
}

export const catalogCounts = { regions: regions.length, treks: catalogTreks.length, gearItems: gearItems.length };
