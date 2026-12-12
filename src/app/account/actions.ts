'use server';

import { refresh, updateTag } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import { profileHandleTag, profileTag } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import {
  profileFromForm,
  profileSchema,
  profileToForm,
  type ProfileFormValues,
} from '@/lib/validation/profile';

export type ProfileFormState = {
  status: 'idle' | 'saved' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<keyof ProfileFormValues, string>>;
  /** Echoed back so React's automatic form reset shows what the user submitted, not stale defaults. */
  values?: ProfileFormValues;
};

export async function updateProfile(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const submitted = profileFromForm(formData);
  const user = await getCurrentUser();
  if (!user) {
    return { status: 'error', message: t('account.saveFailed'), values: submitted };
  }

  const parsed = profileSchema.safeParse(submitted);
  if (!parsed.success) {
    const fieldErrors: ProfileFormState['fieldErrors'] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof ProfileFormValues;
      fieldErrors[key] ??= issue.message;
    }
    return { status: 'error', fieldErrors, values: submitted };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      display_name: parsed.data.displayName,
      handle: parsed.data.handle,
      home_city: parsed.data.homeCity,
      bio: parsed.data.bio,
      fitness_level: parsed.data.fitnessLevel,
    })
    .eq('user_id', user.id);

  if (error) {
    if (error.code === '23505') {
      return { status: 'error', fieldErrors: { handle: t('account.handleTaken') }, values: submitted };
    }
    console.error('Profile update failed', { code: error.code });
    return { status: 'error', message: t('account.saveFailed'), values: submitted };
  }

  // The old handle's cached page and a cached "not found" for the new one both need to go.
  updateTag(profileTag(user.id));
  updateTag(profileHandleTag(parsed.data.handle));
  refresh();
  return { status: 'saved', message: t('account.saved'), values: profileToForm(parsed.data) };
}
