'use server';

import { redirect } from 'next/navigation';
import { refresh, updateTag } from 'next/cache';
import { z } from 'zod';
import { canReviewContent, isStaff } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { profileTag, tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { formFields } from '@/lib/validation/community';

export type DecisionState = { status: 'idle' | 'error'; message?: string };

const decisionSchema = z.object({
  id: z.uuid(),
  decision: z.enum(['approve', 'reject']),
  note: z.string().trim().max(1000).optional(),
});

function parseDecision(formData: FormData) {
  return decisionSchema.safeParse(formFields(formData, ['id', 'decision', 'note'] as const));
}

const notAllowed: DecisionState = { status: 'error', message: t('community.notAllowed') };

export async function reviewRevisionAction(_prev: DecisionState, formData: FormData): Promise<DecisionState> {
  const parsed = parseDecision(formData);
  const user = await getCurrentUser();
  if (!parsed.success) return { status: 'error', message: t('validation.id') };
  if (!user || !canReviewContent(user.roles, user.profile.tier)) return notAllowed;

  const supabase = await createClient();
  const { data: revision } = await supabase
    .from('trek_revisions')
    .select('editor_id, treks(slug)')
    .eq('id', parsed.data.id)
    .maybeSingle();
  const { error } = await supabase.rpc('review_revision', {
    p_revision_id: parsed.data.id,
    p_approve: parsed.data.decision === 'approve',
    p_note: parsed.data.note ?? undefined,
  });
  if (error) return { status: 'error', message: databaseMessage(error) };

  if (parsed.data.decision === 'approve' && revision?.treks) {
    updateTag(tags.trek(revision.treks.slug));
    updateTag(tags.treks);
    updateTag(profileTag(revision.editor_id));
  }
  redirect('/admin/revisions?done=1');
}

export async function reviewDraftAction(_prev: DecisionState, formData: FormData): Promise<DecisionState> {
  const parsed = parseDecision(formData);
  const user = await getCurrentUser();
  if (!parsed.success) return { status: 'error', message: t('validation.id') };
  if (!user || !canReviewContent(user.roles, user.profile.tier)) return notAllowed;

  const supabase = await createClient();
  const { data: draft } = await supabase.from('treks').select('created_by').eq('id', parsed.data.id).maybeSingle();
  const { error } = await supabase.rpc('review_trek_draft', {
    p_trek_id: parsed.data.id,
    p_publish: parsed.data.decision === 'approve',
    p_note: parsed.data.note ?? undefined,
  });
  if (error) return { status: 'error', message: databaseMessage(error) };
  if (parsed.data.decision === 'approve') {
    updateTag(tags.treks);
    if (draft?.created_by) updateTag(profileTag(draft.created_by));
  }
  redirect('/admin/revisions?done=1');
}

async function setVerification(table: 'trek_logs' | 'certifications', formData: FormData): Promise<DecisionState> {
  const parsed = parseDecision(formData);
  const user = await getCurrentUser();
  if (!parsed.success) return { status: 'error', message: t('validation.id') };
  if (!user || !isStaff(user.roles)) return notAllowed;

  const supabase = await createClient();
  // The guard_verification trigger records who verified it and blocks verifying your own record.
  const { data, error } = await supabase
    .from(table)
    .update({ verification_status: parsed.data.decision === 'approve' ? 'verified' : 'rejected' })
    .eq('id', parsed.data.id)
    .eq('verification_status', 'pending')
    .select('user_id')
    .maybeSingle();
  if (error) return { status: 'error', message: databaseMessage(error) };
  if (data) updateTag(profileTag(data.user_id));
  refresh();
  return { status: 'idle' };
}

export async function verifyLogAction(_prev: DecisionState, formData: FormData) {
  return setVerification('trek_logs', formData);
}

export async function verifyCertificationAction(_prev: DecisionState, formData: FormData) {
  return setVerification('certifications', formData);
}
