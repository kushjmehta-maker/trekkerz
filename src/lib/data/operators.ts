import { cacheLife, cacheTag } from 'next/cache';
import type { Tier } from '@/lib/auth/roles';
import type { BookingMethod } from '@/lib/booking/cta';
import type { Money } from '@/lib/money';
import { rankOperators, type SafetyDisclosure } from '@/lib/operators/disclosure';
import type { Database } from '@/lib/supabase/database.types';
import { createPublicClient } from '@/lib/supabase/public';
import { tags } from './tags';

type BatchStatus = Database['public']['Enums']['batch_status'];

export interface OperatorSummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  website: string | null;
  /** Shown on the operator's page so trekkers can contact them directly. */
  contactEmail: string | null;
  licenceInfo: string | null;
  /** How trekkers book: on the operator's website, by contacting it, or on Trekkerz. */
  bookingMethod: BookingMethod;
  /** Registered business details, shown before booking as the e-commerce rules require. */
  business: { legalName: string | null; address: string | null; phone: string | null };
  verified: boolean;
  /** Paid placement. Shown as a label only; never used for ordering. */
  sponsored: boolean;
  isSample: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  regions: { name: string; slug: string }[];
  safety: SafetyDisclosure | null;
}

export interface PublicBatch {
  id: string;
  operatorId: string;
  trekId: string;
  trekSlug: string;
  trekName: string;
  startDate: string;
  endDate: string;
  price: Money;
  seatsLeft: number;
  seatsTotal: number;
  status: BatchStatus;
  /** The departure's own page on the operator's website, if it has one. */
  bookingUrl: string | null;
}

export interface OperatorReview {
  id: string;
  ratingOverall: number;
  ratingSafety: number | null;
  ratingGuides: number | null;
  ratingFood: number | null;
  body: string | null;
  trekkedOn: string | null;
  isVerified: boolean;
  createdAt: string;
  trek: { name: string; slug: string } | null;
  author: { displayName: string; handle: string; tier: Tier } | null;
}

export interface OperatorDetail extends OperatorSummary {
  batches: PublicBatch[];
  reviews: OperatorReview[];
}

export interface TrekOperatorOffer {
  operator: OperatorSummary;
  batches: PublicBatch[];
  nextDeparture: string | null;
}

const OPERATOR_COLUMNS = `id, slug, name, description, website, contact_email, licence_info, verified, sponsored, is_sample, rating_cache, rating_count,
  booking_method, legal_name, business_address, contact_phone,
  operator_regions(regions(name, slug)),
  operator_safety(trekkers_per_guide, max_batch_size, leader_certifications, carries_oxygen, carries_sat_phone,
    first_aid_level, insurance_included, cancellation_policy, updated_at)`;

interface OperatorRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  website: string | null;
  contact_email: string | null;
  licence_info: string | null;
  booking_method: BookingMethod;
  legal_name: string | null;
  business_address: string | null;
  contact_phone: string | null;
  verified: boolean;
  sponsored: boolean;
  is_sample: boolean;
  rating_cache: number | null;
  rating_count: number;
  operator_regions: { regions: { name: string; slug: string } | null }[];
  operator_safety: {
    trekkers_per_guide: number | null;
    max_batch_size: number | null;
    leader_certifications: string | null;
    carries_oxygen: boolean | null;
    carries_sat_phone: boolean | null;
    first_aid_level: string | null;
    insurance_included: boolean | null;
    cancellation_policy: string | null;
    updated_at: string;
  } | null;
}

export function toSafety(row: OperatorRow['operator_safety']): SafetyDisclosure | null {
  if (!row) return null;
  return {
    trekkersPerGuide: row.trekkers_per_guide,
    maxBatchSize: row.max_batch_size,
    leaderCertifications: row.leader_certifications,
    carriesOxygen: row.carries_oxygen,
    carriesSatPhone: row.carries_sat_phone,
    firstAidLevel: row.first_aid_level,
    insuranceIncluded: row.insurance_included,
    cancellationPolicy: row.cancellation_policy,
    updatedAt: row.updated_at,
  };
}

function toSummary(row: OperatorRow): OperatorSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    website: row.website,
    contactEmail: row.contact_email,
    licenceInfo: row.licence_info,
    bookingMethod: row.booking_method,
    business: { legalName: row.legal_name, address: row.business_address, phone: row.contact_phone },
    verified: row.verified,
    sponsored: row.sponsored,
    isSample: row.is_sample,
    ratingAvg: row.rating_cache === null ? null : Number(row.rating_cache),
    ratingCount: row.rating_count,
    regions: row.operator_regions
      .flatMap((r) => (r.regions ? [r.regions] : []))
      .sort((a, b) => a.name.localeCompare(b.name)),
    safety: toSafety(row.operator_safety),
  };
}

const BATCH_COLUMNS =
  'id, operator_id, trek_id, start_date, end_date, price_minor, currency, seats_left, seats_total, status, booking_url, treks!inner(slug, name, status)';

interface BatchRowData {
  id: string;
  operator_id: string;
  trek_id: string;
  start_date: string;
  end_date: string;
  price_minor: number;
  currency: string;
  seats_left: number;
  seats_total: number;
  status: BatchStatus;
  booking_url: string | null;
  treks: { slug: string; name: string };
}

function toBatch(row: BatchRowData): PublicBatch {
  return {
    id: row.id,
    operatorId: row.operator_id,
    trekId: row.trek_id,
    trekSlug: row.treks.slug,
    trekName: row.treks.name,
    startDate: row.start_date,
    endDate: row.end_date,
    price: { amountMinor: row.price_minor, currency: row.currency },
    seatsLeft: row.seats_left,
    seatsTotal: row.seats_total,
    status: row.status,
    bookingUrl: row.booking_url,
  };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Upcoming departures that are open or full (cancelled and closed batches are hidden). */
function upcomingBatchQuery(supabase: ReturnType<typeof createPublicClient>) {
  return supabase
    .from('batches')
    .select(BATCH_COLUMNS)
    .in('status', ['open', 'full'])
    .eq('treks.status', 'published')
    .gte('start_date', today())
    .order('start_date');
}

/** Operators approved to appear publicly, alphabetically. */
export async function getListedOperators(): Promise<OperatorSummary[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(tags.operators);

  const { data, error } = await createPublicClient()
    .from('operators')
    .select(OPERATOR_COLUMNS)
    .eq('listed', true)
    .order('name');
  if (error) throw new Error(`Loading operators failed: ${error.message}`);
  return data.map(toSummary);
}

export async function getOperatorBySlug(slug: string): Promise<OperatorDetail | null> {
  'use cache';
  cacheLife('hours');
  cacheTag(tags.operators, tags.operator(slug), tags.batches);

  const supabase = createPublicClient();
  const { data: row, error } = await supabase
    .from('operators')
    .select(OPERATOR_COLUMNS)
    .eq('slug', slug)
    .eq('listed', true)
    .maybeSingle();
  if (error) throw new Error(`Loading operator failed: ${error.message}`);
  if (!row) return null;

  const [batches, reviews] = await Promise.all([
    upcomingBatchQuery(supabase).eq('operator_id', row.id).limit(50),
    supabase
      .from('reviews')
      .select(
        'id, rating_overall, rating_safety, rating_guides, rating_food, body, trekked_on, is_verified, created_at, treks(name, slug), profiles(display_name, handle, tier)',
      )
      .eq('operator_id', row.id)
      .order('is_verified', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50),
  ]);
  if (batches.error || reviews.error) throw new Error('Loading operator details failed.');

  return {
    ...toSummary(row),
    batches: batches.data.map(toBatch),
    reviews: reviews.data.map((r) => ({
      id: r.id,
      ratingOverall: r.rating_overall,
      ratingSafety: r.rating_safety,
      ratingGuides: r.rating_guides,
      ratingFood: r.rating_food,
      body: r.body,
      trekkedOn: r.trekked_on,
      isVerified: r.is_verified,
      createdAt: r.created_at,
      trek: r.treks,
      author: r.profiles ? { displayName: r.profiles.display_name, handle: r.profiles.handle, tier: r.profiles.tier } : null,
    })),
  };
}

/** Listed operators with upcoming departures on a trek, in compare-table order (never by payment). */
export async function getTrekOperatorOffers(trekId: string): Promise<TrekOperatorOffer[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(tags.operators, tags.batches);

  const supabase = createPublicClient();
  const { data: batches, error } = await upcomingBatchQuery(supabase).eq('trek_id', trekId).limit(200);
  if (error) throw new Error(`Loading batches failed: ${error.message}`);

  const byOperator = new Map<string, PublicBatch[]>();
  for (const batch of batches.map(toBatch)) {
    byOperator.set(batch.operatorId, [...(byOperator.get(batch.operatorId) ?? []), batch]);
  }
  if (byOperator.size === 0) return [];

  const { data: operators, error: opError } = await supabase
    .from('operators')
    .select(OPERATOR_COLUMNS)
    .in('id', [...byOperator.keys()])
    .eq('listed', true);
  if (opError) throw new Error(`Loading operators failed: ${opError.message}`);

  const offers = operators.map((row) => {
    const operatorBatches = byOperator.get(row.id) ?? [];
    const open = operatorBatches.find((b) => b.status === 'open' && b.seatsLeft > 0);
    return { operator: toSummary(row), batches: operatorBatches, nextDeparture: open?.startDate ?? null };
  });
  return rankOperators(offers.map((o) => ({ ...o, name: o.operator.name, safety: o.operator.safety }))).map(
    ({ operator, batches: b, nextDeparture }) => ({ operator, batches: b, nextDeparture }),
  );
}
