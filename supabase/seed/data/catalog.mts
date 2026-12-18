// SAMPLE DATA: fictional operators, partners and test users for development only.
import type { RegionSlug } from './treks.mts';

export interface SeedOperator {
  slug: string;
  name: string;
  description: string;
  website: string;
  licenceInfo: string | null;
  verified: boolean;
  sponsored: boolean;
  /** How trekkers book: contact the operator, its own website, or Trekkerz (payments in test mode). */
  bookingMethod: 'contact' | 'website' | 'trekkerz';
  bookingUrl: string | null;
  /** Registered business details shown on the operator page; null for an unfinished profile. */
  business: { legalName: string; address: string; phone: string } | null;
  regions: RegionSlug[];
  safety: {
    trekkersPerGuide: number | null;
    maxBatchSize: number | null;
    leaderCertifications: string | null;
    carriesOxygen: boolean | null;
    carriesSatPhone: boolean | null;
    firstAidLevel: string | null;
    insuranceIncluded: boolean | null;
    cancellationPolicy: string | null;
  };
}

export const operators: SeedOperator[] = [
  {
    slug: 'ridgeline-trek-co',
    name: 'Ridgeline Trek Co.',
    description: 'Fictional sample operator running small-batch treks in Uttarakhand and Himachal.',
    website: 'https://example.com/ridgeline',
    licenceInfo: 'Sample state tourism registration. Verify before publishing.',
    verified: true,
    sponsored: false,
    bookingMethod: 'trekkerz',
    bookingUrl: null,
    business: { legalName: 'Ridgeline Trek Company (sample)', address: 'Sample address, Rajpur Road, Dehradun, Uttarakhand 248001', phone: '+91 90000 00011' },
    regions: ['uttarakhand', 'himachal-pradesh'],
    safety: {
      trekkersPerGuide: 6,
      maxBatchSize: 16,
      leaderCertifications: 'BMC, AMC, Wilderness First Responder',
      carriesOxygen: true,
      carriesSatPhone: true,
      firstAidLevel: 'Wilderness First Responder (80 hours)',
      insuranceIncluded: true,
      cancellationPolicy: 'Full refund 30+ days before start; 50% between 15 and 30 days; no refund within 15 days.',
    },
  },
  {
    slug: 'bugyal-trails',
    name: 'Bugyal Trails',
    description: 'Fictional sample operator focused on Garhwal winter treks.',
    website: 'https://example.com/bugyal-trails',
    licenceInfo: null,
    verified: false,
    sponsored: false,
    bookingMethod: 'contact',
    bookingUrl: null,
    business: null,
    regions: ['uttarakhand'],
    safety: {
      trekkersPerGuide: 8,
      maxBatchSize: 20,
      leaderCertifications: 'BMC',
      carriesOxygen: true,
      carriesSatPhone: null,
      firstAidLevel: 'Wilderness First Aid (16 hours)',
      insuranceIncluded: null,
      cancellationPolicy: 'Trek voucher valid for 12 months for cancellations 10+ days before start.',
    },
  },
  {
    slug: 'snowline-expeditions',
    name: 'Snowline Expeditions',
    description: 'Fictional sample operator running Himachal crossover and lake treks.',
    website: 'https://example.com/snowline',
    licenceInfo: 'Sample adventure tourism registration. Verify before publishing.',
    verified: true,
    sponsored: false,
    bookingMethod: 'website',
    bookingUrl: 'https://example.com/snowline/book',
    business: { legalName: 'Snowline Expeditions LLP (sample)', address: 'Sample address, Old Manali Road, Manali, Himachal Pradesh 175131', phone: '+91 90000 00013' },
    regions: ['himachal-pradesh'],
    safety: {
      trekkersPerGuide: 7,
      maxBatchSize: 12,
      leaderCertifications: 'BMC, AMC',
      carriesOxygen: true,
      carriesSatPhone: true,
      firstAidLevel: 'Wilderness First Responder',
      insuranceIncluded: true,
      cancellationPolicy: 'Full refund 21+ days before start; 25% retained within 21 days.',
    },
  },
  {
    // Deliberately sponsored with a thin disclosure: shows that payment is labelled and never boosts ranking.
    slug: 'deodar-trekking-collective',
    name: 'Deodar Trekking Collective',
    description: 'Fictional sample operator offering budget group departures.',
    website: 'https://example.com/deodar',
    licenceInfo: null,
    verified: false,
    sponsored: true,
    bookingMethod: 'contact',
    bookingUrl: null,
    business: null,
    regions: ['uttarakhand', 'himachal-pradesh'],
    safety: {
      trekkersPerGuide: null,
      maxBatchSize: 24,
      leaderCertifications: null,
      carriesOxygen: false,
      carriesSatPhone: false,
      firstAidLevel: null,
      insuranceIncluded: false,
      cancellationPolicy: null,
    },
  },
];

/** Batch start is either `daysFromNow` or the next occurrence of month/day. */
export interface SeedBatch {
  key: string;
  operator: string;
  trek: string;
  start: { daysFromNow: number } | { month: number; day: number };
  priceInr: number;
  seatsTotal: number;
  seatsLeft: number;
  /** This departure's own page on the operator's website. */
  bookingUrl?: string;
}

export const batches: SeedBatch[] = [
  // Already started, so the operator can mark the seeded booking on it as completed (flow 4).
  { key: 'b0', operator: 'ridgeline-trek-co', trek: 'brahmatal', start: { daysFromNow: -8 }, priceInr: 12900, seatsTotal: 16, seatsLeft: 14 },
  { key: 'b1', operator: 'ridgeline-trek-co', trek: 'kedarkantha', start: { daysFromNow: 14 }, priceInr: 12500, seatsTotal: 16, seatsLeft: 9 },
  { key: 'b2', operator: 'bugyal-trails', trek: 'kedarkantha', start: { daysFromNow: 21 }, priceInr: 10900, seatsTotal: 20, seatsLeft: 14 },
  { key: 'b3', operator: 'deodar-trekking-collective', trek: 'kedarkantha', start: { daysFromNow: 28 }, priceInr: 9500, seatsTotal: 24, seatsLeft: 20 },
  { key: 'b4', operator: 'ridgeline-trek-co', trek: 'brahmatal', start: { daysFromNow: 35 }, priceInr: 13200, seatsTotal: 16, seatsLeft: 16 },
  { key: 'b5', operator: 'bugyal-trails', trek: 'dayara-bugyal', start: { daysFromNow: 45 }, priceInr: 9800, seatsTotal: 20, seatsLeft: 18 },
  { key: 'b6', operator: 'snowline-expeditions', trek: 'kareri-lake', start: { month: 3, day: 20 }, priceInr: 7500, seatsTotal: 12, seatsLeft: 12 },
  { key: 'b7', operator: 'snowline-expeditions', trek: 'hampta-pass', start: { month: 6, day: 14 }, priceInr: 14500, seatsTotal: 12, seatsLeft: 10, bookingUrl: 'https://example.com/snowline/hampta-pass' },
  { key: 'b8', operator: 'ridgeline-trek-co', trek: 'hampta-pass', start: { month: 6, day: 21 }, priceInr: 15900, seatsTotal: 16, seatsLeft: 16 },
  { key: 'b9', operator: 'deodar-trekking-collective', trek: 'bhrigu-lake', start: { month: 5, day: 24 }, priceInr: 10500, seatsTotal: 24, seatsLeft: 24 },
  { key: 'b10', operator: 'ridgeline-trek-co', trek: 'valley-of-flowers', start: { month: 8, day: 2 }, priceInr: 16800, seatsTotal: 16, seatsLeft: 12 },
];

/** Paid sample bookings (mock provider). Seats taken are already reflected in the batches above. */
export const bookings = [
  { key: 'member-b0', user: 'member', batch: 'b0', trekkers: ['Test Member', 'Asha Rao'], mode: 'full' as const },
  { key: 'trekker-b1', user: 'trekker', batch: 'b1', trekkers: ['Test Trekker', 'Vikram Sen'], mode: 'deposit' as const },
];

export const gearItems: Array<{ key: string; name: string; category: string }> = [
  { key: 'shoes', name: 'Trekking shoes with ankle support', category: 'footwear' },
  { key: 'gaiters', name: 'Gaiters', category: 'footwear' },
  { key: 'socks', name: 'Woollen socks (3 pairs)', category: 'clothing' },
  { key: 'base', name: 'Thermal base layers', category: 'clothing' },
  { key: 'pants', name: 'Quick-dry trek pants (2)', category: 'clothing' },
  { key: 'fleece', name: 'Fleece jacket', category: 'clothing' },
  { key: 'down', name: 'Down or synthetic insulated jacket', category: 'clothing' },
  { key: 'shell', name: 'Waterproof jacket or poncho', category: 'clothing' },
  { key: 'cap', name: 'Woollen cap', category: 'accessories' },
  { key: 'suncap', name: 'Sun cap', category: 'accessories' },
  { key: 'glasses', name: 'UV400 sunglasses', category: 'accessories' },
  { key: 'gloves', name: 'Waterproof gloves', category: 'accessories' },
  { key: 'headlamp', name: 'Headlamp with spare batteries', category: 'accessories' },
  { key: 'bottles', name: 'Water bottles (2 litres total)', category: 'accessories' },
  { key: 'backpack', name: 'Backpack 50 to 60 L with rain cover', category: 'packs' },
  { key: 'daypack', name: 'Daypack 20 L', category: 'packs' },
  { key: 'poles', name: 'Trekking poles', category: 'technical' },
  { key: 'microspikes', name: 'Microspikes', category: 'technical' },
  { key: 'sunscreen', name: 'Sunscreen SPF 50 and lip balm', category: 'health' },
  { key: 'firstaid', name: 'Personal first-aid kit', category: 'health' },
];

export const gearPartners: Array<{
  key: string;
  name: string;
  city: string;
  type: 'rental' | 'retail';
  url: string;
  affiliateCode: string;
  region: RegionSlug | null;
  location: { lat: number; lon: number } | null;
}> = [
  { key: 'sankri', name: 'Sankri Trek Rentals (sample)', city: 'Sankri', type: 'rental', url: 'https://example.com/sankri-rentals', affiliateCode: 'TRKZ-SANKRI', region: 'uttarakhand', location: { lat: 31.0761, lon: 78.1879 } },
  { key: 'manali', name: 'Manali Gear Hub (sample)', city: 'Manali', type: 'rental', url: 'https://example.com/manali-gear', affiliateCode: 'TRKZ-MANALI', region: 'himachal-pradesh', location: { lat: 32.2432, lon: 77.1892 } },
  { key: 'online', name: 'Basecamp Outfitters (sample)', city: 'Online', type: 'retail', url: 'https://example.com/basecamp-outfitters', affiliateCode: 'TRKZ-ONLINE', region: null, location: null },
];

export type SeedTier = 'member' | 'trekker' | 'verified_trekker' | 'trail_expert';
export type SeedRole = 'operator_admin' | 'moderator' | 'admin';

export interface SeedUser {
  key: string;
  email: string;
  handle: string;
  displayName: string;
  tier: SeedTier;
  roles: Array<{ role: SeedRole; operator?: string }>;
}

/** One test user per role. They sign in with SEED_USER_PASSWORD via the dev login. */
export const users: SeedUser[] = [
  { key: 'member', email: 'member@trekkerz.test', handle: 'test_member', displayName: 'Test Member', tier: 'member', roles: [] },
  { key: 'trekker', email: 'trekker@trekkerz.test', handle: 'test_trekker', displayName: 'Test Trekker', tier: 'trekker', roles: [] },
  { key: 'verified', email: 'verified@trekkerz.test', handle: 'test_verified', displayName: 'Test Verified Trekker', tier: 'verified_trekker', roles: [] },
  { key: 'expert', email: 'expert@trekkerz.test', handle: 'test_expert', displayName: 'Test Trail Expert', tier: 'trail_expert', roles: [] },
  { key: 'operator', email: 'operator@trekkerz.test', handle: 'test_operator', displayName: 'Test Operator Admin', tier: 'member', roles: [{ role: 'operator_admin', operator: 'ridgeline-trek-co' }] },
  { key: 'moderator', email: 'moderator@trekkerz.test', handle: 'test_moderator', displayName: 'Test Moderator', tier: 'member', roles: [{ role: 'moderator' }] },
  { key: 'admin', email: 'admin@trekkerz.test', handle: 'test_admin', displayName: 'Test Admin', tier: 'member', roles: [{ role: 'admin' }] },
];

export interface SeedLog {
  key: string;
  user: string;
  trek: string;
  start: string;
  end: string;
  status: 'self' | 'pending' | 'verified';
  evidenceType: 'gpx' | 'certificate' | 'booking' | 'photo' | null;
  /** The operator the trek was done with; a verified log naming it makes operator reviews count. */
  operator?: string;
  /** File in the owner's evidence folder, uploaded by upload-files.mts. Pending logs need one. */
  evidenceFile?: string;
}

export const trekLogs: SeedLog[] = [
  { key: 'trekker-kareri', user: 'trekker', trek: 'kareri-lake', start: '2025-10-10', end: '2025-10-12', status: 'self', evidenceType: null, operator: 'snowline-expeditions' },
  { key: 'trekker-beaskund', user: 'trekker', trek: 'beas-kund', start: '2026-05-16', end: '2026-05-19', status: 'pending', evidenceType: 'certificate', evidenceFile: 'beas-kund-certificate.pdf' },
  { key: 'verified-kedarkantha', user: 'verified', trek: 'kedarkantha', start: '2024-12-20', end: '2024-12-25', status: 'verified', evidenceType: 'certificate', operator: 'ridgeline-trek-co' },
  { key: 'verified-brahmatal', user: 'verified', trek: 'brahmatal', start: '2025-01-15', end: '2025-01-20', status: 'verified', evidenceType: 'certificate', operator: 'ridgeline-trek-co' },
  { key: 'verified-hampta', user: 'verified', trek: 'hampta-pass', start: '2025-06-10', end: '2025-06-14', status: 'verified', evidenceType: 'gpx' },
  { key: 'expert-rupin', user: 'expert', trek: 'rupin-pass', start: '2023-05-20', end: '2023-05-27', status: 'verified', evidenceType: 'certificate' },
  { key: 'expert-pinparvati', user: 'expert', trek: 'pin-parvati-pass', start: '2024-08-05', end: '2024-08-15', status: 'verified', evidenceType: 'gpx' },
];

export const certifications = [
  { key: 'expert-bmc', user: 'expert', type: 'bmc' as const, issuer: 'Sample mountaineering institute', year: 2019 },
];

/** Only reviews tied to verified logs count toward operator ratings. */
export const reviews = [
  { key: 'r1', user: 'verified', log: 'verified-kedarkantha', operator: 'ridgeline-trek-co', overall: 5, safety: 5, guides: 5, food: 4, body: 'Small group, briefings every evening and a clear turnaround time on summit day. Sample review.' },
  { key: 'r2', user: 'verified', log: 'verified-brahmatal', operator: 'ridgeline-trek-co', overall: 4, safety: 5, guides: 4, food: 3, body: 'Well run and safe; food was basic. Sample review.' },
  { key: 'r3', user: 'trekker', log: 'trekker-kareri', operator: 'snowline-expeditions', overall: 2, safety: 3, guides: 2, food: 2, body: 'Self-reported sample review; does not count toward the rating.' },
];

/** Sample community content so trek pages show Q&A and recent conditions. */
export const questions = [
  {
    key: 'q-kedarkantha-first',
    trek: 'kedarkantha',
    user: 'member',
    body: 'Is Kedarkantha a sensible first Himalayan trek in late December? I run 5 km three times a week. (Sample question)',
    answers: [
      {
        key: 'a-kedarkantha-first-1',
        user: 'verified',
        accepted: true,
        body: 'Yes, it is one of the most common first winter treks. Expect -10 °C nights at base camp and a long summit day. Train with stairs and a loaded backpack for 6 weeks before. (Sample answer)',
      },
      {
        key: 'a-kedarkantha-first-2',
        user: 'expert',
        accepted: false,
        body: 'Agree. Pick an operator with a clear turnaround time on summit day and carry microspikes; the final ridge is icy in late December. (Sample answer)',
      },
    ],
  },
  {
    key: 'q-hampta-crossing',
    trek: 'hampta-pass',
    user: 'trekker',
    body: 'How deep are the stream crossings after Balu ka Ghera in early July? (Sample question)',
    answers: [] as Array<{ key: string; user: string; accepted: boolean; body: string }>,
  },
];

/** observedDaysAgo is relative to the day the seed runs. */
export const conditionReports = [
  {
    key: 'c-kedarkantha-1',
    trek: 'kedarkantha',
    user: 'verified',
    observedDaysAgo: 3,
    snow: 'Knee-deep above Juda ka Talab',
    weather: 'Clear mornings, cloud after 2 pm',
    trailStatus: 'Open; icy on the summit ridge',
    note: 'Microspikes needed from base camp upwards. (Sample report)',
  },
  {
    key: 'c-kedarkantha-2',
    trek: 'kedarkantha',
    user: 'expert',
    observedDaysAgo: 12,
    snow: 'Patchy above 3,000 m',
    weather: 'Light snowfall overnight',
    trailStatus: 'Open',
    note: 'Road from Purola to Sankri was clear. (Sample report)',
  },
];
