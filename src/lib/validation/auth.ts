import { z } from 'zod';
import { t } from '@/lib/i18n';

export const emailSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email(t('validation.email'))),
});

export const otpSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email(t('validation.email'))),
  token: z
    .string()
    .transform((v) => v.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6,10}$/, t('validation.code'))),
});
