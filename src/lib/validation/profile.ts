import { z } from 'zod';
import { t } from '@/lib/i18n';

/** Empty optional text fields are stored as null. */
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === '' ? null : v));

export const profileSchema = z.object({
  displayName: z.string().trim().min(1, t('validation.displayName')).max(80, t('validation.displayName')),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,30}$/, t('validation.handle')),
  homeCity: optionalText(80, t('validation.homeCity')),
  bio: optionalText(1000, t('validation.bio')),
  fitnessLevel: z
    .union([
      z.literal(''),
      z.coerce.number().int(t('validation.fitnessLevel')).min(1, t('validation.fitnessLevel')).max(5, t('validation.fitnessLevel')),
    ])
    .transform((v) => (v === '' ? null : v)),
});

export type ProfileInput = z.input<typeof profileSchema>;
export type Profile = z.output<typeof profileSchema>;
export type ProfileFormValues = Record<'displayName' | 'handle' | 'homeCity' | 'bio' | 'fitnessLevel', string>;

/** Read the profile form fields; missing fields become empty strings so the schema reports them. */
export function profileFromForm(formData: FormData): ProfileFormValues {
  const field = (name: string) => {
    const value = formData.get(name);
    return typeof value === 'string' ? value : '';
  };
  return {
    displayName: field('displayName'),
    handle: field('handle'),
    homeCity: field('homeCity'),
    bio: field('bio'),
    fitnessLevel: field('fitnessLevel'),
  };
}

/** Saved profile values as form strings. */
export function profileToForm(profile: Profile): ProfileFormValues {
  return {
    displayName: profile.displayName,
    handle: profile.handle,
    homeCity: profile.homeCity ?? '',
    bio: profile.bio ?? '',
    fitnessLevel: profile.fitnessLevel?.toString() ?? '',
  };
}

export const DELETE_CONFIRMATION = 'DELETE';

/** Account deletion asks the user to type DELETE (any case), so it cannot happen by accident. */
export const deleteAccountSchema = z.object({
  confirm: z.coerce
    .string()
    .trim()
    .refine((value) => value.toUpperCase() === DELETE_CONFIRMATION, t('account.delete.confirmMismatch')),
});
