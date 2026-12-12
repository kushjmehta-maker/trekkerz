'use server';

import { refresh, updateTag } from 'next/cache';
import { tierAtLeast, isStaff } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { profileTag, tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import {
  acceptAnswerSchema,
  answerSchema,
  conditionReportSchema,
  formFields,
  questionSchema,
  savedTrekSchema,
} from '@/lib/validation/community';

export type CommunityFormState = {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Echoed on error so React's form reset does not wipe what the user typed. */
  values?: Record<string, string>;
};

function fieldErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form');
    errors[key] ??= issue.message;
  }
  return errors;
}

const failed = (values: Record<string, string>, message = t('community.failed')): CommunityFormState => ({
  status: 'error',
  message,
  values,
});

export async function askQuestion(_prev: CommunityFormState, formData: FormData): Promise<CommunityFormState> {
  const values = formFields(formData, ['trekId', 'body'] as const);
  const user = await getCurrentUser();
  if (!user) return failed(values, t('community.notAllowed'));

  const parsed = questionSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const supabase = await createClient();
  const { error } = await supabase
    .from('questions')
    .insert({ trek_id: parsed.data.trekId, user_id: user.id, body: parsed.data.body });
  if (error) {
    console.error('askQuestion failed', { code: error.code });
    return failed(values);
  }
  updateTag(tags.community(parsed.data.trekId));
  return { status: 'success', message: t('community.asked') };
}

export async function answerQuestion(_prev: CommunityFormState, formData: FormData): Promise<CommunityFormState> {
  const values = formFields(formData, ['questionId', 'body'] as const);
  const user = await getCurrentUser();
  if (!user) return failed(values, t('community.notAllowed'));

  const parsed = answerSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const supabase = await createClient();
  const { data: question } = await supabase
    .from('questions')
    .select('trek_id')
    .eq('id', parsed.data.questionId)
    .maybeSingle();
  if (!question) return failed(values);

  const { error } = await supabase
    .from('answers')
    .insert({ question_id: parsed.data.questionId, user_id: user.id, body: parsed.data.body });
  if (error) {
    console.error('answerQuestion failed', { code: error.code });
    return failed(values);
  }
  updateTag(tags.community(question.trek_id));
  updateTag(profileTag(user.id));
  return { status: 'success', message: t('community.answered') };
}

/** Marks one answer as most helpful and clears the flag on the question's other answers. */
export async function acceptAnswer(formData: FormData): Promise<void> {
  const parsed = acceptAnswerSchema.safeParse(formFields(formData, ['answerId'] as const));
  const user = await getCurrentUser();
  if (!parsed.success || !user) return;

  const supabase = await createClient();
  const { data: answer } = await supabase
    .from('answers')
    .select('id, question_id, user_id, questions(trek_id, user_id)')
    .eq('id', parsed.data.answerId)
    .maybeSingle();
  if (!answer?.questions) return;

  // The database enforces the same rule (guard_answer trigger); this avoids a pointless round trip.
  const allowed =
    answer.questions.user_id === user.id || isStaff(user.roles) || tierAtLeast(user.profile.tier, 'trail_expert');
  if (!allowed) return;

  const cleared = await supabase
    .from('answers')
    .update({ accepted: false })
    .eq('question_id', answer.question_id)
    .neq('id', answer.id);
  const accepted = await supabase.from('answers').update({ accepted: true }).eq('id', answer.id);
  if (cleared.error || accepted.error) {
    console.error('acceptAnswer failed', { code: cleared.error?.code ?? accepted.error?.code });
    return;
  }
  updateTag(tags.community(answer.questions.trek_id));
  updateTag(profileTag(answer.user_id));
}

export async function addConditionReport(_prev: CommunityFormState, formData: FormData): Promise<CommunityFormState> {
  const values = formFields(formData, ['trekId', 'observedOn', 'snow', 'weather', 'trailStatus', 'note'] as const);
  const user = await getCurrentUser();
  if (!user) return failed(values, t('community.notAllowed'));

  const parsed = conditionReportSchema(new Date()).safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const supabase = await createClient();
  const { error } = await supabase.from('condition_reports').insert({
    trek_id: parsed.data.trekId,
    user_id: user.id,
    observed_on: parsed.data.observedOn,
    snow: parsed.data.snow,
    weather: parsed.data.weather,
    trail_status: parsed.data.trailStatus,
    note: parsed.data.note,
  });
  if (error) {
    console.error('addConditionReport failed', { code: error.code });
    return failed(values);
  }
  updateTag(tags.community(parsed.data.trekId));
  updateTag(profileTag(user.id));
  return { status: 'success', message: t('community.reportPosted') };
}

export async function toggleSavedTrek(formData: FormData): Promise<void> {
  const parsed = savedTrekSchema.safeParse(formFields(formData, ['trekId'] as const));
  const user = await getCurrentUser();
  if (!parsed.success || !user) return;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('saved_treks')
    .select('trek_id')
    .eq('user_id', user.id)
    .eq('trek_id', parsed.data.trekId)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from('saved_treks').delete().eq('user_id', user.id).eq('trek_id', parsed.data.trekId)
    : await supabase.from('saved_treks').insert({ user_id: user.id, trek_id: parsed.data.trekId });
  if (error) console.error('toggleSavedTrek failed', { code: error.code });
  refresh();
}
