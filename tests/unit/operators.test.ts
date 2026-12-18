import { describe, expect, it } from 'vitest';
import { disclosedCount, EMPTY_SAFETY, rankOperators, type SafetyDisclosure } from '@/lib/operators/disclosure';
import { ratingSummary, safetyValue } from '@/lib/operators/format';
import {
  batchSchema,
  batchUpdateSchema,
  bookingMethodSchema,
  operatorProfileSchema,
  operatorRegistrationSchema,
  reviewSchema,
  safetySchema,
} from '@/lib/validation/operator';

const REGION = '49642094-7112-40e6-8b5f-4167be287381';
const business = { legalName: 'Himalayan Steps LLP', businessAddress: '12 Rajpur Road, Dehradun 248001', contactPhone: '+91 98765 43210' };
const ID = '55609f5a-2deb-46a9-b123-d7fd92016d2d';
const full: SafetyDisclosure = {
  trekkersPerGuide: 6,
  maxBatchSize: 16,
  leaderCertifications: 'BMC',
  carriesOxygen: true,
  carriesSatPhone: false,
  firstAidLevel: 'WFR',
  insuranceIncluded: false,
  cancellationPolicy: 'Full refund 30 days out',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('safety disclosure', () => {
  it('counts "No" as disclosed and blanks as not', () => {
    expect(disclosedCount(full)).toBe(8);
    expect(disclosedCount({ ...full, carriesOxygen: null, cancellationPolicy: '' })).toBe(6);
    expect(disclosedCount(null)).toBe(0);
    expect(disclosedCount(EMPTY_SAFETY)).toBe(0);
  });

  it('always renders missing fields as "Not disclosed"', () => {
    expect(safetyValue(null, 'carriesOxygen')).toBe('Not disclosed');
    expect(safetyValue(full, 'carriesSatPhone')).toBe('No');
    expect(safetyValue(full, 'trekkersPerGuide')).toBe('1 guide per 6 trekkers');
    expect(safetyValue(full, 'maxBatchSize')).toBe('16 people');
  });

  it('summarises ratings from verified reviews only', () => {
    expect(ratingSummary(null, 0)).toBe('No verified reviews yet');
    expect(ratingSummary(4.5, 2)).toBe('4.5 out of 5 · 2 verified reviews');
    expect(ratingSummary(5, 1)).toBe('5.0 out of 5 · 1 verified review');
  });
});

describe('rankOperators', () => {
  const op = (name: string, safety: SafetyDisclosure | null, nextDeparture: string | null, sponsored = false) => ({
    name,
    safety,
    nextDeparture,
    sponsored,
  });

  it('orders by disclosure completeness, then next departure, then name', () => {
    const ranked = rankOperators([
      op('Thin', { ...EMPTY_SAFETY, maxBatchSize: 24 }, '2026-01-01'),
      op('Later', full, '2026-03-01'),
      op('Sooner', full, '2026-02-01'),
      op('No dates', full, null),
      op('Alpha', full, '2026-02-01'),
    ]);
    expect(ranked.map((o) => o.name)).toEqual(['Alpha', 'Sooner', 'Later', 'No dates', 'Thin']);
  });

  it('ignores sponsorship entirely', () => {
    const plain = [op('A', full, '2026-02-01'), op('B', { ...full, carriesOxygen: null }, '2026-01-01')];
    const sponsored = plain.map((o) => ({ ...o, sponsored: o.name === 'B' }));
    expect(rankOperators(sponsored).map((o) => o.name)).toEqual(rankOperators(plain).map((o) => o.name));
    expect(rankOperators(sponsored)[0].name).toBe('A');
  });
});

describe('operator validation', () => {
  it('validates the company profile', () => {
    const ok = operatorProfileSchema.parse({
      name: ' Himalayan Steps ',
      description: '',
      website: 'https://example.com',
      licenceInfo: ' Reg. no. 1234, Uttarakhand Tourism Development Board ',
      contactEmail: 'ops@example.com',
      ...business,
      regionIds: [REGION],
    });
    expect(ok).toMatchObject({
      name: 'Himalayan Steps',
      description: null,
      licenceInfo: 'Reg. no. 1234, Uttarakhand Tourism Development Board',
      legalName: 'Himalayan Steps LLP',
      acceptTerms: false,
    });
    const bad = operatorProfileSchema.safeParse({
      name: 'X',
      description: '',
      website: 'javascript:alert(1)',
      licenceInfo: '',
      contactEmail: 'nope',
      legalName: ' ',
      businessAddress: 'Dehradun',
      contactPhone: '12345',
      regionIds: [],
    });
    expect(bad.error?.issues.map((i) => i.path[0])).toEqual([
      'name',
      'website',
      'licenceInfo',
      'contactEmail',
      'legalName',
      'businessAddress',
      'contactPhone',
      'regionIds',
    ]);
  });

  it('needs the operator terms to register, and a customer care number the database accepts', () => {
    const profile = {
      name: 'Himalayan Steps',
      description: '',
      website: '',
      licenceInfo: 'Reg. no. 1234, UTDB',
      contactEmail: 'ops@example.com',
      ...business,
      regionIds: [REGION],
    };
    expect(operatorRegistrationSchema.safeParse(profile).error?.issues.map((i) => i.path[0])).toEqual(['acceptTerms']);
    expect(operatorRegistrationSchema.parse({ ...profile, acceptTerms: 'on' }).acceptTerms).toBe(true);
    const phone = (contactPhone: string) => operatorProfileSchema.safeParse({ ...profile, contactPhone }).success;
    expect(phone('0135-2345678')).toBe(true);
    // The database requires a digit first (after an optional +).
    expect(phone('(0135) 2345678')).toBe(false);
    expect(phone('call us')).toBe(false);
  });

  it('needs an https booking page for website bookings', () => {
    expect(bookingMethodSchema.parse({ bookingMethod: 'contact', bookingUrl: '' })).toEqual({ bookingMethod: 'contact', bookingUrl: null });
    expect(bookingMethodSchema.parse({ bookingMethod: 'website', bookingUrl: ' https://example.com/treks ' }).bookingUrl).toBe(
      'https://example.com/treks',
    );
    const field = (values: Record<string, string>) => bookingMethodSchema.safeParse(values).error?.issues.map((i) => i.path[0]);
    expect(field({ bookingMethod: 'website', bookingUrl: '' })).toEqual(['bookingUrl']);
    expect(field({ bookingMethod: 'website', bookingUrl: 'http://example.com/treks' })).toEqual(['bookingUrl']);
    expect(field({ bookingMethod: 'paypal', bookingUrl: '' })).toEqual(['bookingMethod']);
    // Links are normalised to what the database accepts (https://, no spaces) instead of failing there.
    const stored = (bookingUrl: string) => bookingMethodSchema.parse({ bookingMethod: 'website', bookingUrl }).bookingUrl;
    expect(stored('HTTPS://Example.com/book')).toBe('https://example.com/book');
    expect(stored('https://example.com/a b')).toBe('https://example.com/a%20b');
    for (const url of [stored('https:example.com'), stored('https:\\\\example.com')]) expect(url).toMatch(/^https:\/\/\S+$/);
  });

  it('maps tri-state safety answers to true, false or null', () => {
    const parsed = safetySchema.parse({
      trekkersPerGuide: '6',
      maxBatchSize: '',
      leaderCertifications: ' BMC ',
      carriesOxygen: 'yes',
      carriesSatPhone: 'no',
      firstAidLevel: '',
      insuranceIncluded: '',
      cancellationPolicy: '',
    });
    expect(parsed).toEqual({
      trekkersPerGuide: 6,
      maxBatchSize: null,
      leaderCertifications: 'BMC',
      carriesOxygen: true,
      carriesSatPhone: false,
      firstAidLevel: null,
      insuranceIncluded: null,
      cancellationPolicy: null,
    });
    expect(safetySchema.safeParse({ ...parsed, trekkersPerGuide: '0', carriesOxygen: 'maybe' }).success).toBe(false);
  });

  it('stores batch prices in paise and only allows future, sensible dates', () => {
    const schema = batchSchema(new Date('2026-06-01T00:00:00Z'));
    const ok = schema.parse({ trekId: ID, startDate: '2026-06-10', endDate: '2026-06-15', priceRupees: '12,500', seatsTotal: '16' });
    expect(ok).toMatchObject({ priceRupees: 1_250_000, seatsTotal: 16 });

    const fields = (values: Record<string, string>) =>
      schema
        .safeParse({ trekId: ID, startDate: '2026-06-10', endDate: '2026-06-15', priceRupees: '12500', seatsTotal: '16', ...values })
        .error?.issues.map((i) => i.path[0]);
    expect(fields({ startDate: '2026-05-31' })).toEqual(['startDate']);
    expect(fields({ endDate: '2026-06-09' })).toEqual(['endDate']);
    expect(fields({ priceRupees: '12500.50' })).toEqual(['priceRupees']);
    expect(fields({ priceRupees: '50' })).toEqual(['priceRupees']);
    expect(fields({ seatsTotal: '0' })).toEqual(['seatsTotal']);
    expect(fields({ bookingUrl: 'http://example.com/dates' })).toEqual(['bookingUrl']);
    expect(schema.parse({ trekId: ID, startDate: '2026-06-10', endDate: '2026-06-15', priceRupees: '12500', seatsTotal: '16', bookingUrl: '' }).bookingUrl).toBeNull();
    expect(batchUpdateSchema.safeParse({ batchId: ID, priceRupees: '9000', seatsTotal: '12', status: 'deleted' }).success).toBe(false);
  });

  it('requires an overall rating and a real review', () => {
    const base = { operatorId: ID, trekLogId: ID, ratingOverall: '4', ratingSafety: '', ratingGuides: '5', ratingFood: '', body: 'Small group and clear turnaround times.' };
    expect(reviewSchema.parse(base)).toMatchObject({ ratingOverall: 4, ratingSafety: null, ratingGuides: 5 });
    expect(reviewSchema.safeParse({ ...base, ratingOverall: '', body: 'Great!' }).error?.issues.map((i) => i.path[0])).toEqual([
      'ratingOverall',
      'body',
    ]);
  });
});
