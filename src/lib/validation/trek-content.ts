import { z } from 'zod';
import { t } from '@/lib/i18n';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, t('validation.textTooLong', { max }))
    .transform((v) => (v === '' ? null : v));

const optionalNumber = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : Number(v)))
    .pipe(z.number(message).min(min, message).max(max, message).nullable());

const altitude = optionalNumber(0, 8849, t('validation.altitude')).pipe(z.number().int(t('validation.altitude')).nullable());

export const daySchema = z.object({
  title: z.string().trim().min(2, t('validation.dayTitle')).max(160, t('validation.dayTitle')),
  distanceKm: z.number().min(0).max(100).nullable(),
  startAltM: z.number().int().min(0).max(8849).nullable(),
  endAltM: z.number().int().min(0).max(8849).nullable(),
  description: z
    .string()
    .trim()
    .max(4000)
    .transform((v) => (v === '' ? null : v))
    .nullable(),
});

export type DayInput = z.output<typeof daySchema>;

const daysSchema = z
  .string()
  .transform((value, ctx) => {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      ctx.addIssue({ code: 'custom', message: t('validation.days') });
      return z.NEVER;
    }
  })
  .pipe(z.array(daySchema, t('validation.days')).min(1, t('validation.days')).max(60, t('validation.days')));

/** Editable trek fields shared by new trek pages and edits. */
export const trekContentSchema = z.object({
  summary: z.string().trim().min(20, t('validation.summary')).max(2000, t('validation.summary')),
  difficulty: z.coerce.number().int().min(1, t('validation.difficulty')).max(5, t('validation.difficulty')),
  maxAltitudeM: altitude,
  distanceKm: optionalNumber(0.1, 2000, t('validation.distance')),
  bestMonths: z
    .array(z.coerce.number().int().min(1).max(12))
    .min(1, t('validation.bestMonths'))
    .transform((months) => [...new Set(months)].sort((a, b) => a - b)),
  startPointName: optionalText(120),
  permitsText: optionalText(2000),
  accessText: optionalText(2000),
  medicalHelpText: optionalText(2000),
  networkText: optionalText(2000),
  safetyNotes: optionalText(2000),
  days: daysSchema,
  gpxPath: optionalText(200),
});

export const newTrekSchema = trekContentSchema.extend({
  name: z.string().trim().min(2, t('validation.trekName')).max(120, t('validation.trekName')),
  regionId: z.uuid(t('validation.region')),
  startLat: optionalNumber(-90, 90, t('validation.coordinates')),
  startLng: optionalNumber(-180, 180, t('validation.coordinates')),
});

export const revisionSchema = trekContentSchema.extend({
  trekId: z.uuid(t('validation.id')),
  note: z.string().trim().min(5, t('validation.revisionNote')).max(500, t('validation.revisionNote')),
});

export type TrekContent = z.output<typeof trekContentSchema>;

const TEXT_FIELDS = [
  'summary',
  'startPointName',
  'permitsText',
  'accessText',
  'medicalHelpText',
  'networkText',
  'safetyNotes',
  'maxAltitudeM',
  'distanceKm',
  'difficulty',
  'days',
  'gpxPath',
] as const;

/** Read trek content fields from a form; best months come from repeated checkboxes. */
export function trekContentFromForm(formData: FormData, extra: readonly string[] = []) {
  const values: Record<string, unknown> = {};
  for (const key of [...TEXT_FIELDS, ...extra]) {
    const value = formData.get(key);
    values[key] = typeof value === 'string' ? value : '';
  }
  values.bestMonths = formData.getAll('bestMonths').filter((v): v is string => typeof v === 'string');
  return values;
}
