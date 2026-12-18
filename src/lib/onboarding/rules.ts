/**
 * Onboarding rules shared by the operator dashboard, the admin screens and the tests. The database
 * enforces the same rules (supabase/migrations/20261215120000_operator_onboarding.sql).
 */

export const DOCUMENT_KINDS = [
  'tourism_registration',
  'gst',
  'business_registration',
  'leader_certificate',
  'first_aid',
  'insurance',
  'other',
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** File types the private `operator-documents` bucket accepts, by extension. */
export const DOCUMENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

/** Mirrors private.required_operator_checks(): staff must tick these before verifying. */
export const OPERATOR_CHECKS = ['licence', 'identity', 'leaders', 'insurance', 'track_record'] as const;
export type OperatorCheck = (typeof OPERATOR_CHECKS)[number];
export const REQUIRED_OPERATOR_CHECKS: readonly OperatorCheck[] = ['licence', 'identity', 'leaders'];

export const PARTNER_CHECKS = ['registration', 'listing', 'shop', 'terms'] as const;
export type PartnerCheck = (typeof PARTNER_CHECKS)[number];
export const REQUIRED_PARTNER_CHECKS: readonly PartnerCheck[] = ['registration', 'shop'];

/** Document groups an operator must upload before asking for verification. */
export type RequiredDocument = 'tourism_registration' | 'identity' | 'leader_certificate';
export const REQUIRED_DOCUMENTS: readonly RequiredDocument[] = ['tourism_registration', 'identity', 'leader_certificate'];

/** Mirrors request_operator_verification(): which required documents are still missing. */
export function missingDocuments(kinds: readonly string[]): RequiredDocument[] {
  const have = new Set(kinds);
  return REQUIRED_DOCUMENTS.filter((group) =>
    group === 'identity' ? !have.has('gst') && !have.has('business_registration') : !have.has(group),
  );
}

export function missingChecks(ticked: readonly string[]): OperatorCheck[] {
  const have = new Set(ticked);
  return REQUIRED_OPERATOR_CHECKS.filter((key) => !have.has(key));
}

export type OnboardingStep = 'profile' | 'terms' | 'documents' | 'safety' | 'departures' | 'verification';

export interface OnboardingState {
  licenceInfo: string | null;
  /** Registered business name, address and customer care phone are all filled in. */
  businessDetails: boolean;
  /** The current version of the operator terms is accepted. */
  termsAccepted: boolean;
  documentKinds: readonly string[];
  safetyDisclosed: number;
  safetyTotal: number;
  upcomingDepartures: number;
  verificationRequested: boolean;
  verified: boolean;
}

/** The getting-started checklist on the operator overview, in order. */
export function onboardingSteps(state: OnboardingState): Array<{ step: OnboardingStep; done: boolean }> {
  return [
    { step: 'profile', done: (state.licenceInfo?.trim().length ?? 0) >= 5 && state.businessDetails },
    { step: 'terms', done: state.termsAccepted },
    { step: 'documents', done: missingDocuments(state.documentKinds).length === 0 },
    { step: 'safety', done: state.safetyTotal > 0 && state.safetyDisclosed === state.safetyTotal },
    { step: 'departures', done: state.upcomingDepartures > 0 },
    { step: 'verification', done: state.verified || state.verificationRequested },
  ];
}
