'use server';

import { refresh, updateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { removePrivateFiles } from '@/lib/account/deletion';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { profileHandleTag, profileTag, tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import {
  deleteAccountSchema,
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

export type DeleteAccountState = { status: 'idle' | 'error'; message?: string };

/**
 * Deletes the signed-in user's account. The database checks (only admin, upcoming paid booking)
 * run first as a dry run, so nothing is removed when deletion is not allowed.
 */
export async function deleteAccount(_prev: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('account.delete.failed') };
  const parsed = deleteAccountSchema.safeParse({ confirm: formData.get('confirm') });
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0].message };

  const supabase = await createClient();
  const check = await supabase.rpc('delete_my_account', { p_dry_run: true });
  if (check.error) return { status: 'error', message: databaseMessage(check.error, t('account.delete.failed')) };

  // Public pages that show this person's posts, so their cached copies can be cleared afterwards.
  const [questions, answers, conditions, reviews] = await Promise.all([
    supabase.from('questions').select('trek_id').eq('user_id', user.id),
    supabase.from('answers').select('questions(trek_id)').eq('user_id', user.id),
    supabase.from('condition_reports').select('trek_id').eq('user_id', user.id),
    supabase.from('reviews').select('operators(slug)').eq('user_id', user.id),
  ]);
  const trekIds = new Set([
    ...(questions.data ?? []).map((row) => row.trek_id),
    ...(answers.data ?? []).flatMap((row) => (row.questions ? [row.questions.trek_id] : [])),
    ...(conditions.data ?? []).map((row) => row.trek_id),
  ]);
  const operatorSlugs = new Set((reviews.data ?? []).flatMap((row) => (row.operators ? [row.operators.slug] : [])));

  if (!(await removePrivateFiles(supabase, user.id))) {
    console.error('Account deletion: removing private files failed');
    return { status: 'error', message: t('account.delete.failed') };
  }

  const { error } = await supabase.rpc('delete_my_account', { p_dry_run: false });
  if (error) {
    console.error('delete_my_account failed', { code: error.code });
    return { status: 'error', message: databaseMessage(error, t('account.delete.failed')) };
  }

  // The user no longer exists, so the sign-out call may fail; clear the session cookies regardless.
  await supabase.auth.signOut().catch(() => undefined);
  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith('sb-')) cookieStore.delete(cookie.name);
  }

  updateTag(profileTag(user.id));
  updateTag(profileHandleTag(user.profile.handle));
  trekIds.forEach((trekId) => updateTag(tags.community(trekId)));
  if (operatorSlugs.size > 0) updateTag(tags.operators);
  operatorSlugs.forEach((slug) => updateTag(tags.operator(slug)));
  redirect('/goodbye');
}

