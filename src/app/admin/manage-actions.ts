'use server';

import { refresh, updateTag } from 'next/cache';
import { z } from 'zod';
import { hasRole, isStaff, TIERS } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { profileTag, tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { formFields } from '@/lib/validation/community';

export type ManageState = { status: 'idle' | 'saved' | 'error'; message?: string; savedAt?: number };

const failed = (message = t('community.notAllowed')): ManageState => ({ status: 'error', message });
const saved = (message: string): ManageState => ({ status: 'saved', message, savedAt: Date.now() });

async function staffContext(adminOnly = false) {
  const user = await getCurrentUser();
  if (!user || !(adminOnly ? hasRole(user.roles, 'admin') : isStaff(user.roles))) return null;
  return { user, supabase: await createClient() };
}

// ---------------------------------------------------------------------------------------------
// Reports

const REMOVABLE = ['question', 'answer', 'condition_report', 'review'] as const;
type Removable = (typeof REMOVABLE)[number];
const TABLE: Record<Removable, 'questions' | 'answers' | 'condition_reports' | 'reviews'> = {
  question: 'questions',
  answer: 'answers',
  condition_report: 'condition_reports',
  review: 'reviews',
};

const closeSchema = z.object({ id: z.uuid(), decision: z.enum(['resolve', 'dismiss', 'remove']) });

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Tags to refresh after removing reported content, looked up before it is deleted. */
async function tagsFor(supabase: Supabase, type: Removable, id: string): Promise<string[]> {
  if (type === 'review') return [tags.operators];
  if (type === 'answer') {
    const { data } = await supabase.from('answers').select('questions(trek_id)').eq('id', id).maybeSingle();
    return data?.questions ? [tags.community(data.questions.trek_id)] : [];
  }
  const { data } = await supabase.from(type === 'question' ? 'questions' : 'condition_reports').select('trek_id').eq('id', id).maybeSingle();
  return data ? [tags.community(data.trek_id)] : [];
}

/** Resolve or dismiss a report; "remove" also deletes the reported content (where removable). */
export async function closeReport(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext();
  const parsed = closeSchema.safeParse(formFields(formData, ['id', 'decision'] as const));
  if (!ctx || !parsed.success) return failed();
  const { supabase } = ctx;

  const { data: report } = await supabase.from('reports').select('entity_type, entity_id').eq('id', parsed.data.id).maybeSingle();
  if (!report) return failed();

  let resolveAll = false;
  if (parsed.data.decision === 'remove') {
    const type = report.entity_type as Removable;
    if (!REMOVABLE.includes(type)) return failed();
    const invalidate = await tagsFor(supabase, type, report.entity_id);
    const { error } = await supabase.from(TABLE[type]).delete().eq('id', report.entity_id);
    if (error) return failed(databaseMessage(error));
    invalidate.forEach((tag) => updateTag(tag));
    resolveAll = true;
  }

  // Removing content settles every open report about it, not just this one.
  let query = supabase.from('reports').update({ status: parsed.data.decision === 'dismiss' ? 'dismissed' : 'resolved' });
  query = resolveAll
    ? query.eq('entity_type', report.entity_type).eq('entity_id', report.entity_id).eq('status', 'open')
    : query.eq('id', parsed.data.id);
  const { error } = await query;
  if (error) return failed(databaseMessage(error));
  refresh();
  return saved(t('admin.reports.done'));
}

// ---------------------------------------------------------------------------------------------
// Operators

const operatorSchema = z.object({
  operatorId: z.uuid(),
  listed: z.literal(['on', '']),
  verified: z.literal(['on', '']),
  sponsored: z.literal(['on', '']),
  commissionPercent: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : Number(v)))
    .pipe(z.number(t('validation.commission')).min(0, t('validation.commission')).max(50, t('validation.commission')).nullable()),
});

export async function updateOperatorAdmin(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext();
  if (!ctx) return failed();
  const parsed = operatorSchema.safeParse(formFields(formData, ['operatorId', 'listed', 'verified', 'sponsored', 'commissionPercent'] as const));
  if (!parsed.success) return failed(parsed.error.issues[0]?.message);

  const isAdmin = hasRole(ctx.user.roles, 'admin');
  const update: { listed: boolean; verified: boolean; sponsored: boolean; commission_bps?: number } = {
    listed: parsed.data.listed === 'on',
    verified: parsed.data.verified === 'on',
    sponsored: parsed.data.sponsored === 'on',
  };
  if (isAdmin && parsed.data.commissionPercent !== null) update.commission_bps = Math.round(parsed.data.commissionPercent * 100);

  const { data, error } = await ctx.supabase.from('operators').update(update).eq('id', parsed.data.operatorId).select('slug');
  if (error || !data?.length) return failed(error ? databaseMessage(error) : undefined);
  updateTag(tags.operators);
  updateTag(tags.operator(data[0].slug));
  refresh();
  return saved(t('admin.operators.saved'));
}

// ---------------------------------------------------------------------------------------------
// Users (admins only)

const tierSchema = z.object({ userId: z.uuid(), tier: z.enum(TIERS as unknown as [string, ...string[]]) });

export async function setUserTier(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext(true);
  const parsed = tierSchema.safeParse(formFields(formData, ['userId', 'tier'] as const));
  if (!ctx || !parsed.success) return failed();
  const { data, error } = await ctx.supabase
    .from('profiles')
    .update({ tier: parsed.data.tier as (typeof TIERS)[number] })
    .eq('user_id', parsed.data.userId)
    .select('user_id');
  if (error || !data?.length) return failed(error ? databaseMessage(error) : undefined);
  updateTag(profileTag(parsed.data.userId));
  refresh();
  return saved(t('admin.users.saved'));
}

const grantSchema = z
  .object({
    userId: z.uuid(),
    role: z.enum(['moderator', 'admin', 'operator_admin']),
    operatorId: z.string().transform((v) => (v === '' ? null : v)).pipe(z.uuid().nullable()),
  })
  .refine((v) => (v.role === 'operator_admin') === (v.operatorId !== null), { path: ['operatorId'], message: t('admin.users.chooseOperator') });

export async function grantRole(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext(true);
  const parsed = grantSchema.safeParse(formFields(formData, ['userId', 'role', 'operatorId'] as const));
  if (!ctx) return failed();
  if (!parsed.success) return failed(parsed.error.issues[0]?.message);
  const { error } = await ctx.supabase.from('user_roles').insert({
    user_id: parsed.data.userId,
    role: parsed.data.role,
    operator_id: parsed.data.operatorId,
    granted_by: ctx.user.id,
  });
  if (error && error.code !== '23505') return failed(databaseMessage(error));
  refresh();
  return saved(t('admin.users.saved'));
}

export async function revokeRole(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext(true);
  const roleId = formData.get('roleId');
  if (!ctx || typeof roleId !== 'string' || !z.uuid().safeParse(roleId).success) return failed();
  const { data, error } = await ctx.supabase.from('user_roles').delete().eq('id', roleId).select('id');
  if (error) return failed(error.code === '42501' ? t('admin.users.selfAdmin') : databaseMessage(error));
  if (!data?.length) return failed();
  refresh();
  return saved(t('admin.users.saved'));
}
