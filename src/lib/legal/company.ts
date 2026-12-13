/**
 * Business details shown on the Terms, Privacy, Refunds and Contact pages. Replace every
 * "[...]" placeholder before launch; until then those pages show a "draft" notice.
 */
export const company = {
  legalName: '[Registered company name]',
  address: '[Registered office address, India]',
  supportEmail: '[support@your-domain]',
  privacyEmail: '[privacy@your-domain]',
  grievanceOfficer: '[Grievance officer name]',
  grievanceEmail: '[grievance@your-domain]',
  jurisdiction: '[City]',
  // Working days within which an approved refund is sent to Razorpay.
  refundProcessingDays: 7,
  // ISO date of the last change to the policies.
  policiesUpdated: '2026-12-13',
};

export type Company = typeof company;

export function hasPlaceholders(details: Company = company): boolean {
  return Object.values(details).some((value) => typeof value === 'string' && value.startsWith('['));
}
