import type { Database } from '@/lib/supabase/database.types';

export type VerificationStatus = Database['public']['Enums']['verification_status'];
export type EvidenceType = Database['public']['Enums']['evidence_type'];
export type CertType = Database['public']['Enums']['cert_type'];

export interface LogbookEntry {
  id: string;
  trekSlug: string | null;
  name: string;
  regionName: string | null;
  startDate: string;
  endDate: string;
  maxAltitudeM: number | null;
  status: VerificationStatus;
  evidenceType: EvidenceType | null;
}

export interface LogbookStats {
  treks: number;
  verifiedTreks: number;
  daysOnTrail: number;
  regions: string[];
  highestAltitudeM: number | null;
}

const DAY_MS = 86_400_000;

/** Calendar days from start to end, both inclusive. Inputs are YYYY-MM-DD. */
export function daysBetween(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / DAY_MS) + 1;
}

/** Profile totals. Rejected logs are ignored; self-reported and pending ones count but are labelled. */
export function logbookStats(entries: readonly LogbookEntry[]): LogbookStats {
  const counted = entries.filter((e) => e.status !== 'rejected');
  const altitudes = counted.map((e) => e.maxAltitudeM).filter((m): m is number => m != null);
  const regions = [...new Set(counted.map((e) => e.regionName).filter((r): r is string => Boolean(r)))].sort();
  return {
    treks: counted.length,
    verifiedTreks: counted.filter((e) => e.status === 'verified').length,
    daysOnTrail: counted.reduce((sum, e) => sum + daysBetween(e.startDate, e.endDate), 0),
    regions,
    highestAltitudeM: altitudes.length ? Math.max(...altitudes) : null,
  };
}

/** Most recent first, so the profile and CV read like a CV. */
export function sortByRecent<T extends { startDate: string }>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => b.startDate.localeCompare(a.startDate));
}
