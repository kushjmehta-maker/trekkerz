/** An operator's safety disclosure. `null` always means "Not disclosed" and is shown as such. */
export interface SafetyDisclosure {
  trekkersPerGuide: number | null;
  maxBatchSize: number | null;
  leaderCertifications: string | null;
  carriesOxygen: boolean | null;
  carriesSatPhone: boolean | null;
  firstAidLevel: string | null;
  insuranceIncluded: boolean | null;
  cancellationPolicy: string | null;
  updatedAt: string | null;
}

export const SAFETY_FIELDS = [
  'trekkersPerGuide',
  'maxBatchSize',
  'leaderCertifications',
  'carriesOxygen',
  'carriesSatPhone',
  'firstAidLevel',
  'insuranceIncluded',
  'cancellationPolicy',
] as const;

export type SafetyField = (typeof SAFETY_FIELDS)[number];

export const EMPTY_SAFETY: SafetyDisclosure = {
  trekkersPerGuide: null,
  maxBatchSize: null,
  leaderCertifications: null,
  carriesOxygen: null,
  carriesSatPhone: null,
  firstAidLevel: null,
  insuranceIncluded: null,
  cancellationPolicy: null,
  updatedAt: null,
};

/** How many safety fields are disclosed. Answering "No" counts: honesty is what is rewarded. */
export function disclosedCount(safety: SafetyDisclosure | null): number {
  if (!safety) return 0;
  return SAFETY_FIELDS.filter((field) => safety[field] !== null && safety[field] !== '').length;
}

export interface RankInput {
  name: string;
  safety: SafetyDisclosure | null;
  /** Earliest upcoming departure (YYYY-MM-DD) for the trek being compared, if any. */
  nextDeparture: string | null;
}

/**
 * Order operators on a trek's compare table: most complete safety disclosure first, then the
 * soonest departure, then name. The input type deliberately has no sponsorship or commission
 * field, so paid placement cannot influence the order.
 */
export function rankOperators<T extends RankInput>(operators: readonly T[]): T[] {
  return [...operators].sort(
    (a, b) =>
      disclosedCount(b.safety) - disclosedCount(a.safety) ||
      compareDates(a.nextDeparture, b.nextDeparture) ||
      a.name.localeCompare(b.name),
  );
}

function compareDates(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a.localeCompare(b);
}
