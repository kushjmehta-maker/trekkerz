/**
 * Business details shown on the Terms, Privacy, Refunds, Operator terms and Contact pages. A value
 * left as a "[...]" placeholder makes those pages show a "draft" notice.
 */
export const company = {
  /** The business name shown as the party behind Trekkerz. Use the registered name once a company exists. */
  legalName: 'Trekkerz',
  /** Business address. Left out for now; the pages show it again once set. */
  address: null as string | null,
  supportEmail: 'support@trekkerz.in',
  privacyEmail: 'privacy@trekkerz.in',
  /** Grievance officer's name. When null, the pages give the role and its email address only. */
  grievanceOfficer: null as string | null,
  grievanceEmail: 'grievance@trekkerz.in',
  jurisdiction: 'Hyderabad',
  // Working days within which an approved refund is sent to Razorpay.
  refundProcessingDays: 7,
  // ISO date of the last change to the policies.
  policiesUpdated: '2026-12-19',
};

export type Company = typeof company;

export function hasPlaceholders(details: Company = company): boolean {
  return Object.values(details).some((value) => typeof value === 'string' && value.startsWith('['));
}
