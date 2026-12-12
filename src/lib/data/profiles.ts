import { cacheLife, cacheTag } from 'next/cache';
import type { Tier } from '@/lib/auth/roles';
import { t } from '@/lib/i18n';
import { earnedBadges, EMPTY_COUNTS, type BadgeId, type ContributionCounts } from '@/lib/logbook/badges';
import {
  logbookStats,
  sortByRecent,
  type CertType,
  type EvidenceType,
  type LogbookEntry,
  type LogbookStats,
  type VerificationStatus,
} from '@/lib/logbook/stats';
import { createPublicClient } from '@/lib/supabase/public';
import { profileHandleTag, profileTag } from './tags';

export interface PublicCertification {
  id: string;
  type: CertType;
  issuer: string;
  year: number | null;
}

export interface PublicProfile {
  userId: string;
  handle: string;
  displayName: string;
  homeCity: string | null;
  bio: string | null;
  tier: Tier;
  createdAt: string;
  entries: LogbookEntry[];
  stats: LogbookStats;
  certifications: PublicCertification[];
  counts: ContributionCounts;
  badges: BadgeId[];
}

/** The embed shape shared by the public profile and the owner's logbook. */
export const LOG_SELECT =
  'id, custom_name, start_date, end_date, max_altitude_m, verification_status, evidence_type, treks(slug, name, regions(name))';

interface LogRow {
  id: string;
  custom_name: string | null;
  start_date: string;
  end_date: string;
  max_altitude_m: number | null;
  verification_status: VerificationStatus;
  evidence_type: EvidenceType | null;
  treks: { slug: string; name: string; regions: { name: string } | null } | null;
}

export function toLogbookEntry(row: LogRow): LogbookEntry {
  return {
    id: row.id,
    trekSlug: row.treks?.slug ?? null,
    name: row.treks?.name ?? row.custom_name ?? t('logbook.unlistedTrek'),
    regionName: row.treks?.regions?.name ?? null,
    startDate: row.start_date,
    endDate: row.end_date,
    maxAltitudeM: row.max_altitude_m,
    status: row.verification_status,
    evidenceType: row.evidence_type,
  };
}

export function toContributionCounts(row: Record<string, number> | null): ContributionCounts {
  if (!row) return EMPTY_COUNTS;
  return {
    approvedEdits: row.approved_edits ?? 0,
    publishedPages: row.published_pages ?? 0,
    verifiedGpx: row.verified_gpx ?? 0,
    answers: row.answers ?? 0,
    acceptedAnswers: row.accepted_answers ?? 0,
    conditionReports: row.condition_reports ?? 0,
    questions: row.questions ?? 0,
  };
}

/**
 * Everything on a public profile and trek CV. Rejected logs and unverified certificates are left
 * out. Tagged by handle (so a new handle shows up at once) and by user (invalidated by logbook,
 * profile and moderation actions); Q&A badge counts catch up within minutes.
 */
export async function getPublicProfile(handle: string): Promise<PublicProfile | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(profileHandleTag(handle));

  const supabase = createPublicClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('user_id, handle, display_name, home_city, bio, tier, created_at')
    .eq('handle', handle)
    .maybeSingle();
  if (!profile) return null;
  cacheTag(profileTag(profile.user_id));

  const [logs, certs, counts] = await Promise.all([
    supabase
      .from('trek_logs')
      .select(LOG_SELECT)
      .eq('user_id', profile.user_id)
      .neq('verification_status', 'rejected')
      .order('start_date', { ascending: false })
      .limit(500),
    supabase
      .from('certifications')
      .select('id, type, issuer, year')
      .eq('user_id', profile.user_id)
      .eq('verification_status', 'verified')
      .order('year', { ascending: false, nullsFirst: false }),
    supabase.rpc('contribution_counts', { p_user_id: profile.user_id }).maybeSingle(),
  ]);
  if (logs.error || certs.error) throw new Error('Could not load the profile.');

  const entries = sortByRecent((logs.data ?? []).map(toLogbookEntry));
  const stats = logbookStats(entries);
  const certifications = certs.data ?? [];
  const contributionCounts = toContributionCounts(counts.data);

  return {
    userId: profile.user_id,
    handle: profile.handle,
    displayName: profile.display_name,
    homeCity: profile.home_city,
    bio: profile.bio,
    tier: profile.tier,
    createdAt: profile.created_at,
    entries,
    stats,
    certifications,
    counts: contributionCounts,
    badges: earnedBadges({
      counts: contributionCounts,
      verifiedTreks: stats.verifiedTreks,
      verifiedCertTypes: certifications.map((c) => c.type),
    }),
  };
}
