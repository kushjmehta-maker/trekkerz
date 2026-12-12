import { z } from 'zod';
import { t } from '@/lib/i18n';

const DAY_MS = 86_400_000;
const id = z.uuid(t('validation.id'));
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === '' ? null : v));

export const questionSchema = z.object({
  trekId: id,
  body: z.string().trim().min(10, t('validation.questionBody')).max(2000, t('validation.questionBody')),
});

export const answerSchema = z.object({
  questionId: id,
  body: z.string().trim().min(2, t('validation.answerBody')).max(4000, t('validation.answerBody')),
});

export const acceptAnswerSchema = z.object({ answerId: id });

export const savedTrekSchema = z.object({ trekId: id });

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** `now` is injected so the allowed date window is testable. Tomorrow is allowed for time-zone slack. */
export function conditionReportSchema(now: Date) {
  const earliest = isoDay(new Date(now.getTime() - 90 * DAY_MS));
  const latest = isoDay(new Date(now.getTime() + DAY_MS));
  return z
    .object({
      trekId: id,
      observedOn: z.iso
        .date(t('validation.observedOn'))
        .refine((d) => d >= earliest && d <= latest, t('validation.observedOn')),
      snow: optionalText(200, t('validation.conditionField')),
      weather: optionalText(200, t('validation.conditionField')),
      trailStatus: optionalText(200, t('validation.conditionField')),
      note: optionalText(2000, t('validation.conditionNote')),
    })
    .refine((r) => r.snow || r.weather || r.trailStatus || r.note, {
      message: t('validation.conditionEmpty'),
      path: ['note'],
    });
}

/** String fields from a FormData, with missing fields as empty strings. */
export function formFields<K extends string>(formData: FormData, keys: readonly K[]): Record<K, string> {
  return Object.fromEntries(
    keys.map((key) => {
      const value = formData.get(key);
      return [key, typeof value === 'string' ? value : ''];
    }),
  ) as Record<K, string>;
}
