import { z } from 'zod';
import { MAX_TREKKERS } from '@/lib/booking/pricing';
import { t } from '@/lib/i18n';

export const phone = z
  .string()
  .trim()
  .refine((v) => /^\+?[\d\s()-]{7,20}$/.test(v) && v.replace(/\D/g, '').length >= 7 && v.replace(/\D/g, '').length <= 15, t('validation.phone'));
export const personName = z.string().trim().min(2, t('validation.personName')).max(120, t('validation.personName'));

export const trekkerSchema = z.object({
  name: z.string().trim().min(2, t('validation.trekkerName')).max(80, t('validation.trekkerName')),
  age: z.coerce.number(t('validation.trekkerAge')).int(t('validation.trekkerAge')).min(5, t('validation.trekkerAge')).max(90, t('validation.trekkerAge')),
});

export const bookingSchema = z
  .object({
    batchId: z.uuid(t('validation.id')),
    trekkersCount: z.coerce.number(t('validation.trekkerCount')).int().min(1, t('validation.trekkerCount')).max(MAX_TREKKERS, t('validation.trekkerCount')),
    trekkers: z.array(trekkerSchema),
    paymentMode: z.enum(['deposit', 'full'], t('validation.paymentMode')),
    contactName: personName,
    contactPhone: phone,
    emergencyName: personName,
    emergencyPhone: phone,
    acceptTerms: z.literal('on', t('booking.termsRequired')),
  })
  .superRefine((value, ctx) => {
    if (value.trekkers.length !== value.trekkersCount) {
      ctx.addIssue({ code: 'custom', path: ['trekkersCount'], message: t('validation.trekkerCount') });
    }
    if (value.contactPhone.replace(/\D/g, '') === value.emergencyPhone.replace(/\D/g, '')) {
      ctx.addIssue({ code: 'custom', path: ['emergencyPhone'], message: t('booking.emergencyHint') });
    }
  });

export type BookingInput = z.output<typeof bookingSchema>;

export const BOOKING_FIELDS = ['batchId', 'trekkersCount', 'paymentMode', 'contactName', 'contactPhone', 'emergencyName', 'emergencyPhone', 'acceptTerms'] as const;

export type BookingFormValues = Record<(typeof BOOKING_FIELDS)[number], string> & { trekkers: { name: string; age: string }[] };

/** Reads `trekker-<i>-name` / `trekker-<i>-age` pairs for the chosen number of trekkers. */
export function bookingFromForm(formData: FormData): BookingFormValues {
  const get = (key: string) => {
    const value = formData.get(key);
    return typeof value === 'string' ? value : '';
  };
  const count = Math.min(Math.max(Number.parseInt(get('trekkersCount'), 10) || 1, 1), MAX_TREKKERS);
  return {
    batchId: get('batchId'),
    trekkersCount: get('trekkersCount'),
    paymentMode: get('paymentMode'),
    contactName: get('contactName'),
    contactPhone: get('contactPhone'),
    emergencyName: get('emergencyName'),
    emergencyPhone: get('emergencyPhone'),
    acceptTerms: get('acceptTerms'),
    trekkers: Array.from({ length: count }, (_, i) => ({ name: get(`trekker-${i}-name`), age: get(`trekker-${i}-age`) })),
  };
}

/** Field errors keyed like the form inputs (`trekker-0-name`), so each shows next to its field. */
export function bookingFieldErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const [first, index, field] = issue.path;
    const key = first === 'trekkers' && typeof index === 'number' ? `trekker-${index}-${String(field)}` : String(first);
    errors[key] ??= issue.message;
  }
  return errors;
}
