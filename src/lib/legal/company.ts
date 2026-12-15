/**
 * Business details shown on the Terms, Privacy, Refunds and Contact pages. Replace every
 * "[...]" placeholder before launch; until then those pages show a "draft" notice.
 */
export const company = {
  legalName: 'Kush Mehta',
  address: '8242, Tower-8, Prestige High Fields, ISB Road, Financial District, Hyderabad, Telangana 500032, India',
  supportEmail: 'support@trekkerz.in',
  privacyEmail: 'privacy@trekkerz.in',
  grievanceOfficer: 'Kush Mehta',
  grievanceEmail: 'grievance@trekkerz.in',
  jurisdiction: 'Hyderabad',
  // Working days within which an approved refund is sent to Razorpay.
  refundProcessingDays: 7,
  // ISO date of the last change to the policies.
  policiesUpdated: '2026-12-15',
};

export type Company = typeof company;

export function hasPlaceholders(details: Company = company): boolean {
  return Object.values(details).some((value) => typeof value === 'string' && value.startsWith('['));
}
