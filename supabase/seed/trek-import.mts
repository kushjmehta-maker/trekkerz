// One trek from the seed data, imported into an existing database (production included) as a
// draft owned by a real account, with its GPX track. A moderator other than that account then
// publishes it at /admin/drafts, which also verifies the track. Run through
// `npm run db:trek -- <slug> --as <email>` (development) or `npm run db:prod -- trek ...`.
import { DOMParser } from '@xmldom/xmldom';
import { distanceToLineKm, GPX_MAX_BYTES, GPX_MAX_START_DISTANCE_KM, parseGpx, toStoredGeoJson } from '../../src/lib/gpx/parse.ts';
import { dayRows, gearFor, gearId, trekRow } from './catalog.mts';
import { treks } from './data/treks.mts';
import { insert, json, lit, raw, seedId, upsert } from './lib.mts';

type Trek = (typeof treks)[number];

export function findTrek(slug: string): Trek {
  const trek = treks.find((t) => t.slug === slug);
  if (!trek) throw new Error(`No trek "${slug}" in supabase/seed/data/treks.mts. Known: ${treks.map((t) => t.slug).join(', ')}`);
  return trek;
}

/**
 * Ids are derived from the slug, so importing again updates the same draft and track. They are
 * kept apart from the seed's ids, so a later seed or catalog load fails on the unique slug instead
 * of overwriting (and publishing) the imported draft.
 */
export const importIds = (slug: string) => ({ trek: seedId(`trek-import:${slug}`), gpx: seedId(`gpx-import:${slug}`) });

export const gpxStoragePath = (userId: string, slug: string) => `${userId}/${importIds(slug).gpx}.gpx`;

/** Parses and checks a GPX file the same way the app checks an upload; returns the stored GeoJSON. */
export function readGpx(xml: string, trek: Trek) {
  if (Buffer.byteLength(xml) > GPX_MAX_BYTES) throw new Error(`The GPX file is over ${GPX_MAX_BYTES / 1024 / 1024} MB.`);
  const parsed = parseGpx(xml, DOMParser);
  if (distanceToLineKm([trek.start.lon, trek.start.lat], parsed.coords) > GPX_MAX_START_DISTANCE_KM) {
    throw new Error(`The GPX track does not pass within ${GPX_MAX_START_DISTANCE_KM} km of ${trek.start.name}.`);
  }
  return toStoredGeoJson(parsed);
}

/** Read-only check run before anything is uploaded: the account, and whether the slug is free. */
export function preflightSql(slug: string, email: string): string {
  const ids = importIds(slug);
  return `select u.id as user_id,
  (select json_agg(json_build_object('id', t.id, 'status', t.status, 'created_by', t.created_by))
     from public.treks t where t.slug = ${lit(slug)} or t.id = ${lit(ids.trek)}) as existing
from auth.users u join public.profiles p on p.user_id = u.id
where lower(u.email) = lower(${lit(email)})`;
}

/**
 * Why an existing row blocks the import, or null if the import may go ahead. Only the draft this
 * script created for the same account can be replaced; anything else is edited in the app.
 */
export function blockReason(
  existing: Array<{ id: string; status: string; created_by: string | null }> | null,
  slug: string,
  userId: string,
): string | null {
  for (const row of existing ?? []) {
    if (row.id !== importIds(slug).trek) return `A trek with the slug "${slug}" already exists (${row.status}). Edit it in the app instead.`;
    if (row.status !== 'draft') return `"${slug}" is already ${row.status}. Edit it in the app instead.`;
    if (row.created_by !== userId) return `The "${slug}" draft belongs to another account. Import it as that account.`;
  }
  return null;
}

/**
 * One statement (a DO block), so the trek, itinerary, gear and track land together or not at all.
 * It repeats the preflight checks under a row lock in case something changed in between.
 */
export function importSql(trek: Trek, userId: string, geojson: unknown): string {
  const ids = importIds(trek.slug);
  const trekRowData = { ...trekRow(trek), id: ids.trek, region_id: raw('v_region'), status: 'draft', is_sample: false, created_by: userId };
  const days = dayRows(trek).map((d) => ({ ...d, id: seedId(`day-import:${trek.slug}:${d.day_number}`), trek_id: ids.trek }));
  const gear = gearFor(trek)
    .map((g) => `(${lit(gearId(g.key))}::uuid, ${lit(g.required)}, ${lit(g.note)}::text)`)
    .join(',\n      ');
  const fail = (message: string) => `raise exception ${lit(message)}`;

  return `do $import$
declare
  v_region uuid;
begin
  select id into v_region from public.regions where slug = ${lit(trek.region)};
  if v_region is null then
    ${fail(`Region "${trek.region}" does not exist in this database.`)};
  end if;
  if not exists (select 1 from public.profiles where user_id = ${lit(userId)}) then
    ${fail('The account has no profile.')};
  end if;
  perform 1 from public.treks where slug = ${lit(trek.slug)} or id = ${lit(ids.trek)} for update;
  if exists (
    select 1 from public.treks
    where (slug = ${lit(trek.slug)} or id = ${lit(ids.trek)})
      and not (id = ${lit(ids.trek)} and status = 'draft' and created_by = ${lit(userId)})
  ) then
    ${fail(`"${trek.slug}" already exists and is not this account's imported draft. Edit it in the app instead.`)};
  end if;

  ${upsert('public.treks', [trekRowData], 'id')}

  delete from public.trek_days where trek_id = ${lit(ids.trek)};
  ${insert('public.trek_days', days)}

  delete from public.trek_gear where trek_id = ${lit(ids.trek)};
  insert into public.trek_gear (trek_id, gear_item_id, required, note)
  select ${lit(ids.trek)}, g.id, v.required, v.note
  from (values
      ${gear}
    ) as v (gear_item_id, required, note)
    join public.gear_items g on g.id = v.gear_item_id;

  ${upsert(
    'public.gpx_tracks',
    [
      {
        id: ids.gpx,
        trek_id: ids.trek,
        uploader_id: userId,
        storage_path: gpxStoragePath(userId, trek.slug),
        geojson: json(geojson),
        verified: false,
      },
    ],
    'id',
  )}
end
$import$;
`;
}
