import { z } from 'zod';
import { t } from '@/lib/i18n';
import { toMinor } from '@/lib/money';
import { BATCH_STATUSES } from './operator-constants';

export { BATCH_STATUSES };

const DAY_MS = 86_400_000;
const id = z.uuid(t('validation.id'));
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, t('validation.textTooLong', { max }))
    .transform((v) => (v === '' ? null : v));

const optionalInt = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : Number(v)))
    .pipe(z.number(message).int(message).min(min, message).max(max, message).nullable());

/** "yes" / "no" / "" (not disclosed) from a radio group. */
const triState = z
  .enum(['yes', 'no', ''], t('validation.id'))
  .transform((v) => (v === '' ? null : v === 'yes'));

export const OPERATOR_PROFILE_FIELDS = [
  'name',
  'description',
  'website',
  'licenceInfo',
  'contactEmail',
  'legalName',
  'businessAddress',
  'contactPhone',
  'acceptTerms',
] as const;

/**
 * Optional https:// link (an operator's booking page); empty means none. Normalised first (so
 * "HTTPS://Example.com/a b" is stored as "https://example.com/a%20b"), then held to the same rule
 * as the database check: https:// and no whitespace.
 */
const httpsUrl = z
  .string()
  .trim()
  .default('')
  .transform((v) => (v === '' ? null : v))
  .pipe(
    z
      .url({ protocol: /^https$/, normalize: true, abort: true, error: t('validation.bookingUrl') })
      .regex(/^https:\/\/\S+$/, t('validation.bookingUrl'))
      .max(500, t('validation.bookingUrl'))
      .nullable(),
  );

/** Customer care number shown publicly. Mirrors the database check on operators.contact_phone. */
const businessPhone = z
  .string()
  .trim()
  .refine((v) => /^\+?[0-9][0-9 ()-]{6,19}$/.test(v) && v.replace(/\D/g, '').length >= 7 && v.replace(/\D/g, '').length <= 15, t('validation.phone'));

export const operatorProfileSchema = z.object({
  name: z.string().trim().min(2, t('validation.operatorName')).max(120, t('validation.operatorName')),
  description: optionalText(4000),
  website: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.url({ protocol: /^https?$/, error: t('validation.website') }).max(300, t('validation.website')).nullable()),
  licenceInfo: z.string().trim().min(5, t('validation.licence')).max(1000, t('validation.textTooLong', { max: 1000 })),
  contactEmail: z.email(t('validation.email')).max(254, t('validation.email')),
  legalName: z.string().trim().min(2, t('validation.legalName')).max(200, t('validation.legalName')),
  businessAddress: z.string().trim().min(10, t('validation.businessAddress')).max(500, t('validation.businessAddress')),
  contactPhone: businessPhone,
  /** "on" when the operator ticks the operator terms box. */
  acceptTerms: z
    .enum(['on', ''], t('validation.id'))
    .default('')
    .transform((v) => v === 'on'),
  regionIds: z.array(id).min(1, t('validation.regions')).max(20, t('validation.regions')),
});

/** Registering also needs the operator terms accepted. */
export const operatorRegistrationSchema = operatorProfileSchema.refine((v) => v.acceptTerms, {
  path: ['acceptTerms'],
  message: t('validation.acceptTerms'),
});

export type OperatorProfileInput = z.output<typeof operatorProfileSchema>;

export const BOOKING_METHOD_FIELDS = ['bookingMethod', 'bookingUrl'] as const;

export const bookingMethodSchema = z
  .object({
    bookingMethod: z.enum(['website', 'contact', 'trekkerz'], t('validation.id')),
    bookingUrl: httpsUrl,
  })
  .superRefine((value, ctx) => {
    if (value.bookingMethod === 'website' && !value.bookingUrl) {
      ctx.addIssue({ code: 'custom', path: ['bookingUrl'], message: t('validation.bookingUrlRequired') });
    }
  });

export const SAFETY_FORM_FIELDS = [
  'trekkersPerGuide',
  'maxBatchSize',
  'leaderCertifications',
  'carriesOxygen',
  'carriesSatPhone',
  'firstAidLevel',
  'insuranceIncluded',
  'cancellationPolicy',
] as const;

export const safetySchema = z.object({
  trekkersPerGuide: optionalInt(1, 50, t('validation.guideRatio')),
  maxBatchSize: optionalInt(1, 200, t('validation.batchSize')),
  leaderCertifications: optionalText(500),
  carriesOxygen: triState,
  carriesSatPhone: triState,
  firstAidLevel: optionalText(200),
  insuranceIncluded: triState,
  cancellationPolicy: optionalText(2000),
});

export type SafetyInput = z.output<typeof safetySchema>;

export const BATCH_FIELDS = ['trekId', 'startDate', 'endDate', 'priceRupees', 'seatsTotal', 'bookingUrl'] as const;
const MAX_PRICE_RUPEES = 1_000_000;

const priceRupees = z
  .string()
  .trim()
  .transform((v) => Number(v.replace(/[,\s]/g, '')))
  .pipe(z.number(t('validation.price')).int(t('validation.price')).min(100, t('validation.price')).max(MAX_PRICE_RUPEES, t('validation.price')))
  .transform((rupees) => toMinor(rupees, 'INR'));

const seatsTotal = z.coerce.number(t('validation.seats')).int(t('validation.seats')).min(1, t('validation.seats')).max(200, t('validation.seats'));

/** `now` is injected so the date window is testable. Prices are whole rupees, stored in paise. */
export function batchSchema(now: Date) {
  const earliest = isoDay(now);
  return z
    .object({
      trekId: id,
      startDate: z.iso.date(t('validation.batchDates')).refine((d) => d >= earliest, t('validation.batchFuture')),
      endDate: z.iso.date(t('validation.batchDates')),
      priceRupees,
      seatsTotal,
      bookingUrl: httpsUrl,
    })
    .superRefine((value, ctx) => {
      if (value.endDate < value.startDate) {
        ctx.addIssue({ code: 'custom', path: ['endDate'], message: t('validation.batchDates') });
      } else if (Date.parse(value.endDate) - Date.parse(value.startDate) > 60 * DAY_MS) {
        ctx.addIssue({ code: 'custom', path: ['endDate'], message: t('validation.logLength') });
      }
    });
}

export const batchUpdateSchema = z.object({
  batchId: id,
  priceRupees,
  seatsTotal,
  status: z.enum(BATCH_STATUSES, t('validation.id')),
  bookingUrl: httpsUrl,
});

export const REVIEW_FIELDS = ['operatorId', 'trekLogId', 'ratingOverall', 'ratingSafety', 'ratingGuides', 'ratingFood', 'body'] as const;

const rating = z.coerce.number(t('validation.rating')).int(t('validation.rating')).min(1, t('validation.rating')).max(5, t('validation.rating'));
const optionalRating = z
  .string()
  .transform((v) => (v === '' ? null : Number(v)))
  .pipe(z.number().int().min(1, t('validation.rating')).max(5, t('validation.rating')).nullable());

export const reviewSchema = z.object({
  operatorId: id,
  trekLogId: z.uuid(t('validation.reviewLog')),
  ratingOverall: rating,
  ratingSafety: optionalRating,
  ratingGuides: optionalRating,
  ratingFood: optionalRating,
  body: z.string().trim().min(20, t('validation.reviewBody')).max(5000, t('validation.reviewBody')),
});
