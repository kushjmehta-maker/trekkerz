'use server';

import { refresh, updateTag } from 'next/cache';
import { z } from 'zod';
import { hasRole, isStaff, TIERS } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { profileTag, tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { pointEwkt } from '@/lib/gear/location';
import { notifyOperatorStatus, notifyPartnerDecision } from '@/lib/onboarding/notify';
import { createClient } from '@/lib/supabase/server';
import { formFields } from '@/lib/validation/community';
import {
  approveApplicationSchema,
  PARTNER_FIELDS,
  parseOperatorChecks,
  partnerSchema,
  rejectApplicationSchema,
} from '@/lib/validation/onboarding';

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

  const { data: before } = await ctx.supabase.from('operators').select('listed, verified').eq('id', parsed.data.operatorId).maybeSingle();
  const { data, error } = await ctx.supabase
    .from('operators')
    .update(update)
    .eq('id', parsed.data.operatorId)
    .select('slug, name, contact_email, listed, verified');
  if (error || !data?.length) return failed(error ? databaseMessage(error) : undefined);
  const after = data[0];
  const news: Array<'listed' | 'verified'> = [];
  if (before && !before.listed && after.listed) news.push('listed');
  if (before && !before.verified && after.verified) news.push('verified');
  await Promise.all(
    news.map((kind) => notifyOperatorStatus({ kind, name: after.name, slug: after.slug, to: [after.contact_email] })),
  );
  updateTag(tags.operators);
  updateTag(tags.operator(after.slug));
  refresh();
  return saved(t('admin.operators.saved'));
}

/** Saves the verification checklist: ticked checks are upserted with their notes, unticked removed. */
export async function saveOperatorChecks(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext();
  const parsed = parseOperatorChecks(formData);
  if (!ctx || !parsed) return failed();
  const ticked = parsed.checks.filter((c) => c.ticked);
  const unticked = parsed.checks.filter((c) => !c.ticked).map((c) => c.key);

  if (unticked.length) {
    const { error } = await ctx.supabase
      .from('operator_verification_checks')
      .delete()
      .eq('operator_id', parsed.operatorId)
      .in('check_key', unticked);
    if (error) return failed(databaseMessage(error));
  }
  if (ticked.length) {
    const { error } = await ctx.supabase
      .from('operator_verification_checks')
      .upsert(ticked.map((c) => ({ operator_id: parsed.operatorId, check_key: c.key, note: c.note })), { onConflict: 'operator_id,check_key' });
    if (error) return failed(databaseMessage(error));
  }
  refresh();
  return saved(t('admin.operators.checksSaved'));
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

// ---------------------------------------------------------------------------------------------
// Gear partners

const PARTNER_FORM_FIELDS = ['name', 'city', 'type', 'url', 'affiliateCode', 'regionId', 'lat', 'lon'] as const;

async function applicantContact(supabase: Supabase, applicationId: string) {
  const { data } = await supabase.from('gear_partner_applications').select('name, contact_email').eq('id', applicationId).maybeSingle();
  return data;
}

/** Approves an application and publishes the partner in one database call. */
export async function approvePartnerApplication(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext();
  if (!ctx) return failed();
  const parsed = approveApplicationSchema.safeParse({
    ...formFields(formData, ['applicationId', 'note', ...PARTNER_FORM_FIELDS] as const),
    checks: formData.getAll('checks').map(String),
  });
  if (!parsed.success) return failed(parsed.error.issues[0]?.message);
  const p = parsed.data;
  const applicant = await applicantContact(ctx.supabase, p.applicationId);
  const { error } = await ctx.supabase.rpc('approve_gear_partner_application', {
    p_application_id: p.applicationId,
    p_name: p.name,
    p_city: p.city,
    p_type: p.type,
    p_url: p.url,
    p_affiliate_code: p.affiliateCode ?? '',
    // Generated RPC types mark every argument non-null; the function accepts null for these three.
    p_region_id: p.regionId as string,
    p_lat: p.lat as number,
    p_lon: p.lon as number,
    p_checks: p.checks,
    p_note: p.note ?? '',
  });
  if (error) return failed(databaseMessage(error));
  if (applicant) await notifyPartnerDecision({ approved: true, name: p.name, to: applicant.contact_email, note: null });
  updateTag(tags.gearPartners);
  refresh();
  return saved(t('admin.partners.approved'));
}

export async function rejectPartnerApplication(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext();
  if (!ctx) return failed();
  const parsed = rejectApplicationSchema.safeParse({
    ...formFields(formData, ['applicationId', 'note'] as const),
    checks: formData.getAll('checks').map(String),
  });
  if (!parsed.success) return failed(parsed.error.issues[0]?.message);
  const { data, error } = await ctx.supabase
    .from('gear_partner_applications')
    .update({ status: 'rejected', checks: parsed.data.checks, review_note: parsed.data.note })
    .eq('id', parsed.data.applicationId)
    .eq('status', 'pending')
    .select('name, contact_email');
  if (error || !data?.length) return failed(error ? databaseMessage(error) : undefined);
  await notifyPartnerDecision({ approved: false, name: data[0].name, to: data[0].contact_email, note: parsed.data.note });
  refresh();
  return saved(t('admin.partners.rejected'));
}

/** Adds a partner (empty partnerId) or edits one. Hiding keeps its click history. */
export async function savePartner(_prev: ManageState, formData: FormData): Promise<ManageState> {
  const ctx = await staffContext();
  if (!ctx) return failed();
  const parsed = partnerSchema.safeParse(formFields(formData, PARTNER_FIELDS));
  if (!parsed.success) return failed(parsed.error.issues[0]?.message);
  const p = parsed.data;
  const row = {
    name: p.name,
    city: p.city,
    type: p.type,
    url: p.url,
    affiliate_code: p.affiliateCode,
    region_id: p.regionId,
    location: p.lat !== null && p.lon !== null ? pointEwkt({ lat: p.lat, lon: p.lon }) : null,
    active: p.active === 'on',
  };
  const { data, error } = p.partnerId
    ? await ctx.supabase.from('gear_partners').update(row).eq('id', p.partnerId).select('id')
    : await ctx.supabase.from('gear_partners').insert(row).select('id');
  if (error || !data?.length) return failed(error ? databaseMessage(error) : undefined);
  updateTag(tags.gearPartners);
  refresh();
  return saved(p.partnerId ? t('admin.partners.saved') : t('admin.partners.added'));
}
