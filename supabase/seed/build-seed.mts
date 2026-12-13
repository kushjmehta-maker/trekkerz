// Builds supabase/seed.sql (gitignored: contains test-user credentials) and sample GPX files.
// Run through `npm run db:seed`, which also applies the SQL and uploads the GPX files.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  addDays,
  insert,
  json,
  lineString,
  lit,
  nextOccurrence,
  point,
  raw,
  seedId,
  smallintArray,
  upsert,
} from './lib.mts';
import { densify, toGeoJson, toGpx } from './gpx.mts';
import { regions, treks } from './data/treks.mts';
import {
  batches,
  bookings,
  certifications,
  conditionReports,
  gearItems,
  gearPartners,
  operators,
  questions,
  reviews,
  trekLogs,
  users,
} from './data/catalog.mts';

const password = process.env.SEED_USER_PASSWORD;
if (!password || password.length < 8) {
  console.error('SEED_USER_PASSWORD must be set in .env.local (at least 8 characters).');
  process.exit(1);
}

const here = import.meta.dirname;
const today = new Date();

const regionId = (slug: string) => seedId(`region:${slug}`);
const trekId = (slug: string) => seedId(`trek:${slug}`);
const operatorId = (slug: string) => seedId(`operator:${slug}`);
const userId = (key: string) => seedId(`user:${key}`);
const gearId = (key: string) => seedId(`gear:${key}`);
const logId = (key: string) => seedId(`log:${key}`);
const trekBySlug = new Map(treks.map((t) => [t.slug, t]));
const sampleTrekIds = treks.map((t) => lit(trekId(t.slug))).join(', ');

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

// Users are inserted directly into auth.users so no emails are sent; the signup trigger creates profiles.
section(
  'test users',
  insert(
    'auth.users',
    users.map((u) => ({
      instance_id: '00000000-0000-0000-0000-000000000000',
      id: userId(u.key),
      aud: 'authenticated',
      role: 'authenticated',
      email: u.email,
      encrypted_password: raw(`extensions.crypt(${lit(password)}, extensions.gen_salt('bf'))`),
      email_confirmed_at: raw('now()'),
      confirmation_token: '',
      recovery_token: '',
      email_change_token_new: '',
      email_change: '',
      raw_app_meta_data: json({ provider: 'email', providers: ['email'] }),
      raw_user_meta_data: json({ full_name: u.displayName }),
      created_at: raw('now()'),
      updated_at: raw('now()'),
    })),
    'on conflict (id) do update set encrypted_password = excluded.encrypted_password, updated_at = now()',
  ),
  insert(
    'auth.identities',
    users.map((u) => ({
      provider_id: userId(u.key),
      user_id: userId(u.key),
      identity_data: json({ sub: userId(u.key), email: u.email, email_verified: true, phone_verified: false }),
      provider: 'email',
      last_sign_in_at: raw('now()'),
      created_at: raw('now()'),
      updated_at: raw('now()'),
    })),
    'on conflict (provider_id, provider) do nothing',
  ),
  ...users.map(
    (u) =>
      `update public.profiles set handle = ${lit(u.handle)}, display_name = ${lit(u.displayName)}, tier = ${lit(u.tier)} where user_id = ${lit(userId(u.key))};`,
  ),
);

section(
  'operators',
  upsert(
    'public.operators',
    operators.map((o) => ({
      id: operatorId(o.slug),
      name: o.name,
      slug: o.slug,
      description: o.description,
      website: o.website,
      licence_info: o.licenceInfo,
      verified: o.verified,
      sponsored: o.sponsored,
      listed: true,
      contact_email: `bookings+${o.slug}@example.com`,
      is_sample: true,
    })),
    'id',
  ),
  insert(
    'public.operator_regions',
    operators.flatMap((o) => o.regions.map((r) => ({ operator_id: operatorId(o.slug), region_id: regionId(r) }))),
    'on conflict do nothing',
  ),
  upsert(
    'public.operator_safety',
    operators.map((o) => ({
      operator_id: operatorId(o.slug),
      trekkers_per_guide: o.safety.trekkersPerGuide,
      max_batch_size: o.safety.maxBatchSize,
      leader_certifications: o.safety.leaderCertifications,
      carries_oxygen: o.safety.carriesOxygen,
      carries_sat_phone: o.safety.carriesSatPhone,
      first_aid_level: o.safety.firstAidLevel,
      insurance_included: o.safety.insuranceIncluded,
      cancellation_policy: o.safety.cancellationPolicy,
    })),
    'operator_id',
  ),
);

section(
  'staff roles',
  insert(
    'public.user_roles',
    users.flatMap((u) =>
      u.roles.map((r) => ({
        user_id: userId(u.key),
        role: r.role,
        operator_id: r.operator ? operatorId(r.operator) : null,
      })),
    ),
    'on conflict on constraint user_roles_unique do nothing',
  ),
);

section(
  'treks',
  upsert(
    'public.treks',
    treks.map((t) => ({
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
      status: 'published',
      is_sample: true,
    })),
    'id',
  ),
  `delete from public.trek_days where trek_id in (${sampleTrekIds});`,
  insert(
    'public.trek_days',
    treks.flatMap((t) =>
      t.days.map((d, i) => ({
        id: seedId(`day:${t.slug}:${i + 1}`),
        trek_id: trekId(t.slug),
        day_number: i + 1,
        title: d.title,
        distance_km: d.km,
        start_alt_m: d.from,
        end_alt_m: d.to,
        description: d.text,
      })),
    ),
  ),
);

const baseGear = [
  'shoes', 'socks', 'base', 'pants', 'fleece', 'down', 'shell', 'cap', 'suncap', 'glasses',
  'headlamp', 'bottles', 'backpack', 'daypack', 'poles', 'sunscreen', 'firstaid',
];

function gearFor(t: (typeof treks)[number]) {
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

section(
  'gear',
  upsert(
    'public.gear_items',
    gearItems.map((g) => ({ id: gearId(g.key), name: g.name, category: g.category })),
    'id',
  ),
  `delete from public.trek_gear where trek_id in (${sampleTrekIds});`,
  insert(
    'public.trek_gear',
    treks.flatMap((t) =>
      gearFor(t).map((g) => ({ trek_id: trekId(t.slug), gear_item_id: gearId(g.key), required: g.required, note: g.note })),
    ),
  ),
  upsert(
    'public.gear_partners',
    gearPartners.map((p) => ({
      id: seedId(`partner:${p.key}`),
      name: p.name,
      city: p.city,
      type: p.type,
      url: p.url,
      affiliate_code: p.affiliateCode,
      region_id: p.region ? regionId(p.region) : null,
      location: p.location ? point(p.location.lat, p.location.lon) : null,
      is_sample: true,
    })),
    'id',
  ),
);

// Sample GPX: written to disk for upload, and stored as GeoJSON for fast map rendering.
const gpxDir = resolve(here, 'gpx');
mkdirSync(gpxDir, { recursive: true });
const gpxRows = treks
  .filter((t) => t.route)
  .map((t) => {
    const points = densify(t.route!);
    writeFileSync(resolve(gpxDir, `${t.slug}.gpx`), toGpx(`${t.name} (sample)`, points));
    return {
      id: seedId(`gpx:${t.slug}`),
      trek_id: trekId(t.slug),
      uploader_id: userId('verified'),
      storage_path: `${userId('verified')}/${t.slug}.gpx`,
      geojson: json(toGeoJson(t.name, points)),
      verified: true,
    };
  });
section('gpx tracks', upsert('public.gpx_tracks', gpxRows, 'id'));

section(
  'batches',
  upsert(
    'public.batches',
    batches.map((b) => {
      const trek = trekBySlug.get(b.trek)!;
      const start =
        'daysFromNow' in b.start ? addDays(today, b.start.daysFromNow) : nextOccurrence(today, b.start.month, b.start.day);
      return {
        id: seedId(`batch:${b.key}`),
        operator_id: operatorId(b.operator),
        trek_id: trekId(b.trek),
        start_date: start,
        end_date: addDays(new Date(`${start}T00:00:00Z`), trek.days.length - 1),
        price_minor: b.priceInr * 100,
        currency: 'INR',
        seats_total: b.seatsTotal,
        seats_left: b.seatsLeft,
        status: 'open',
      };
    }),
    'id',
  ),
);

const bookingIds = bookings.map((b) => lit(seedId(`booking:${b.key}`))).join(', ');

section(
  'test leftovers',
  // Clicks recorded by the RLS test suite use this visitor-hash prefix.
  `delete from public.gear_clicks where visitor_hash like '${'f'.repeat(48)}%';`,
  `delete from public.reports where reason like 'RLS%';`,
);

section(
  'bookings',
  // Development only: lets the "test payment" button confirm bookings. Never set in production.
  `insert into private.app_settings (key, value) values ('mock_payments', 'true') on conflict (key) do update set value = excluded.value;`,
  // Logs created by marking a seeded booking completed are reset with it.
  `delete from public.trek_logs where booking_id in (${bookingIds});`,
  upsert(
    'public.bookings',
    bookings.map((b) => {
      const batch = batches.find((x) => x.key === b.batch)!;
      const amount = batch.priceInr * 100 * b.trekkers.length;
      return {
        id: seedId(`booking:${b.key}`),
        batch_id: seedId(`batch:${b.batch}`),
        user_id: userId(b.user),
        trekkers_count: b.trekkers.length,
        trekker_details: json(b.trekkers.map((name) => ({ name, age: 30 }))),
        amount_minor: amount,
        currency: 'INR',
        commission_bps: 1000,
        payment_mode: b.mode,
        payable_now_minor: b.mode === 'full' ? amount : Math.round(amount * 0.2),
        payment_status: 'paid',
        provider: 'mock',
        provider_order_id: `mock_seed_${b.key}`,
        provider_payment_id: `mock_pay_seed_${b.key}`,
        paid_at: raw('now()'),
        hold_expires_at: null,
        contact_name: b.trekkers[0],
        contact_email: `${b.user}@trekkerz.test`,
        contact_phone: '+91 90000 00000',
        emergency_name: 'Sample Emergency Contact',
        emergency_phone: '+91 90000 00009',
        completion_status: 'pending',
        completed_confirmed_by: null,
        completed_at: null,
        needs_attention: false,
      };
    }),
    'id',
  ),
);
section(
  'logbook',
  upsert(
    'public.trek_logs',
    trekLogs.map((l) => ({
      id: logId(l.key),
      user_id: userId(l.user),
      trek_id: trekId(l.trek),
      operator_id: l.operator ? operatorId(l.operator) : null,
      start_date: l.start,
      end_date: l.end,
      max_altitude_m: trekBySlug.get(l.trek)!.maxAltitudeM,
      evidence_type: l.evidenceType,
      evidence_path: l.evidenceFile ? `${userId(l.user)}/${l.evidenceFile}` : null,
      verification_status: l.status,
      verified_by: l.status === 'verified' ? userId('moderator') : null,
      verified_at: l.status === 'verified' ? raw('now()') : null,
    })),
    'id',
  ),
  upsert(
    'public.certifications',
    certifications.map((c) => ({
      id: seedId(`cert:${c.key}`),
      user_id: userId(c.user),
      type: c.type,
      issuer: c.issuer,
      year: c.year,
      verification_status: 'verified',
      verified_by: userId('moderator'),
      verified_at: raw('now()'),
    })),
    'id',
  ),
  upsert(
    'public.reviews',
    reviews.map((r) => {
      const log = trekLogs.find((l) => l.key === r.log)!;
      return {
        id: seedId(`review:${r.key}`),
        user_id: userId(r.user),
        trek_id: trekId(log.trek),
        operator_id: operatorId(r.operator),
        trek_log_id: logId(r.log),
        rating_overall: r.overall,
        rating_safety: r.safety,
        rating_guides: r.guides,
        rating_food: r.food,
        body: r.body,
      };
    }),
    'id',
  ),
);

section(
  'community',
  upsert(
    'public.questions',
    questions.map((q) => ({ id: seedId(`question:${q.key}`), trek_id: trekId(q.trek), user_id: userId(q.user), body: q.body })),
    'id',
  ),
  upsert(
    'public.answers',
    questions.flatMap((q) =>
      q.answers.map((a) => ({
        id: seedId(`answer:${a.key}`),
        question_id: seedId(`question:${q.key}`),
        user_id: userId(a.user),
        body: a.body,
        accepted: a.accepted,
      })),
    ),
    'id',
  ),
  upsert(
    'public.condition_reports',
    conditionReports.map((c) => ({
      id: seedId(`condition:${c.key}`),
      trek_id: trekId(c.trek),
      user_id: userId(c.user),
      observed_on: addDays(today, -c.observedDaysAgo),
      snow: c.snow,
      weather: c.weather,
      trail_status: c.trailStatus,
      note: c.note,
    })),
    'id',
  ),
);

// One DO block so the CLI runs it as a single atomic statement.
const sql = `-- GENERATED by supabase/seed/build-seed.mts. Do not edit or commit: contains test-user credentials.
do $seed$
begin
${statements.join('\n')}
end
$seed$;
`;

writeFileSync(resolve(here, '..', 'seed.sql'), sql);
console.log(
  `Wrote supabase/seed.sql (${regions.length} regions, ${treks.length} treks, ${operators.length} operators, ` +
    `${batches.length} batches, ${gpxRows.length} GPX, ${gearItems.length} gear items, ${gearPartners.length} partners, ${users.length} users)`,
);
