'use server';

import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { formFields } from '@/lib/validation/community';
import { REVIEW_FIELDS, reviewSchema } from '@/lib/validation/operator';

export type ReviewFormState = {
  status: 'idle' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<(typeof REVIEW_FIELDS)[number], string>>;
  values?: Record<(typeof REVIEW_FIELDS)[number], string>;
};

export async function submitReview(_prev: ReviewFormState, formData: FormData): Promise<ReviewFormState> {
  const values = formFields(formData, REVIEW_FIELDS);
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('reviewForm.signIn'), values };

  const parsed = reviewSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: ReviewFormState['fieldErrors'] = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path[0] as keyof typeof fieldErrors] ??= issue.message;
    return { status: 'error', fieldErrors, values };
  }

  const supabase = await createClient();
  const [{ data: log }, { data: operator }] = await Promise.all([
    supabase
      .from('trek_logs')
      .select('id, trek_id')
      .eq('id', parsed.data.trekLogId)
      .eq('user_id', user.id)
      .neq('verification_status', 'rejected')
      .not('trek_id', 'is', null)
      .maybeSingle(),
    supabase.from('operators').select('id, slug').eq('id', parsed.data.operatorId).eq('listed', true).maybeSingle(),
  ]);
  if (!log?.trek_id) return { status: 'error', fieldErrors: { trekLogId: t('validation.reviewLog') }, values };
  if (!operator) return { status: 'error', message: t('reviewForm.failed'), values };

  // is_verified, trekked_on and the trek are set by the prepare_review trigger, never trusted from here.
  const { error } = await supabase.from('reviews').insert({
    user_id: user.id,
    trek_id: log.trek_id,
    operator_id: operator.id,
    trek_log_id: log.id,
    rating_overall: parsed.data.ratingOverall,
    rating_safety: parsed.data.ratingSafety,
    rating_guides: parsed.data.ratingGuides,
    rating_food: parsed.data.ratingFood,
    body: parsed.data.body,
  });
  if (error) {
    if (error.code === '23505') return { status: 'error', message: t('reviewForm.duplicate'), values };
    console.error('submitReview failed', { code: error.code });
    return { status: 'error', message: t('reviewForm.failed'), values };
  }

  updateTag(tags.operators);
  updateTag(tags.operator(operator.slug));
  redirect(`/operators/${operator.slug}#reviews`);
}
