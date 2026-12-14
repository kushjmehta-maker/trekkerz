'use server';

import { refresh, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { canManageOperator } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { profileTag, tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { formFields } from '@/lib/validation/community';
import {
  BATCH_FIELDS,
  batchSchema,
  batchUpdateSchema,
  OPERATOR_PROFILE_FIELDS,
  operatorProfileSchema,
  SAFETY_FORM_FIELDS,
  safetySchema,
} from '@/lib/validation/operator';

export type OperatorFormState = {
  status: 'idle' | 'saved' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<string, string>>;
  values?: Record<string, string | string[]>;
  savedAt?: number;
};

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const errors: Partial<Record<string, string>> = {};
  for (const issue of issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}

/** Resolves the operator from the form and checks the user may manage it; RLS re-checks every write. */
async function managedOperator(formData: FormData) {
  const operatorId = formData.get('operatorId');
  const user = await getCurrentUser();
  if (!user || typeof operatorId !== 'string' || !canManageOperator(user.roles, operatorId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('operators').select('id, slug').eq('id', operatorId).maybeSingle();
  return data ? { user, supabase, operator: data } : null;
}

function invalidateOperator(slug: string) {
  updateTag(tags.operators);
  updateTag(tags.operator(slug));
}

function profileValues(formData: FormData) {
  return { ...formFields(formData, OPERATOR_PROFILE_FIELDS), regionIds: formData.getAll('regionIds').map(String) };
}

export async function registerOperator(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = profileValues(formData);
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('operator.saveFailed'), values };

  const parsed = operatorProfileSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('register_operator', {
    p_name: parsed.data.name,
    p_description: parsed.data.description ?? '',
    p_website: parsed.data.website ?? '',
    p_licence_info: parsed.data.licenceInfo ?? '',
    p_contact_email: parsed.data.contactEmail,
    p_region_ids: parsed.data.regionIds,
  });
  if (error) {
    console.error('register_operator failed', { code: error.code });
    return { status: 'error', message: databaseMessage(error, t('operator.saveFailed')), values };
  }
  const { id } = data as { id: string };
  redirect(`/operator/${id}?registered=1`);
}

export async function updateOperatorProfile(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = profileValues(formData);
  const ctx = await managedOperator(formData);
  if (!ctx) return { status: 'error', message: t('operator.saveFailed'), values };

  const parsed = operatorProfileSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const { supabase, operator } = ctx;
  const { data, error } = await supabase
    .from('operators')
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
      website: parsed.data.website,
      licence_info: parsed.data.licenceInfo,
      contact_email: parsed.data.contactEmail,
    })
    .eq('id', operator.id)
    .select('id');
  if (error || !data?.length) {
    return { status: 'error', message: error ? databaseMessage(error, t('operator.saveFailed')) : t('operator.saveFailed'), values };
  }

  const { data: current } = await supabase.from('operator_regions').select('region_id').eq('operator_id', operator.id);
  const existing = new Set((current ?? []).map((r) => r.region_id));
  const wanted = new Set(parsed.data.regionIds);
  const removed = [...existing].filter((id) => !wanted.has(id));
  const added = [...wanted].filter((id) => !existing.has(id));
  if (removed.length) {
    await supabase.from('operator_regions').delete().eq('operator_id', operator.id).in('region_id', removed);
  }
  if (added.length) {
    const { error: regionError } = await supabase
      .from('operator_regions')
      .insert(added.map((region_id) => ({ operator_id: operator.id, region_id })));
    if (regionError) return { status: 'error', message: t('operator.saveFailed'), values };
  }

  invalidateOperator(operator.slug);
  refresh();
  return { status: 'saved', message: t('operator.saved'), savedAt: Date.now() };
}

export async function updateSafety(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = formFields(formData, SAFETY_FORM_FIELDS);
  const ctx = await managedOperator(formData);
  if (!ctx) return { status: 'error', message: t('operator.saveFailed'), values };

  const parsed = safetySchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const { supabase, operator } = ctx;
  const s = parsed.data;
  const { data, error } = await supabase
    .from('operator_safety')
    .upsert({
      operator_id: operator.id,
      trekkers_per_guide: s.trekkersPerGuide,
      max_batch_size: s.maxBatchSize,
      leader_certifications: s.leaderCertifications,
      carries_oxygen: s.carriesOxygen,
      carries_sat_phone: s.carriesSatPhone,
      first_aid_level: s.firstAidLevel,
      insurance_included: s.insuranceIncluded,
      cancellation_policy: s.cancellationPolicy,
    })
    .select('operator_id');
  if (error || !data?.length) {
    return { status: 'error', message: error ? databaseMessage(error, t('operator.saveFailed')) : t('operator.saveFailed'), values };
  }

  invalidateOperator(operator.slug);
  refresh();
  return { status: 'saved', message: t('operator.saved'), values, savedAt: Date.now() };
}

export async function createBatch(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = formFields(formData, BATCH_FIELDS);
  const ctx = await managedOperator(formData);
  if (!ctx) return { status: 'error', message: t('operator.saveFailed'), values };

  const parsed = batchSchema(new Date()).safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const { supabase, operator } = ctx;
  const { data: trek } = await supabase
    .from('treks')
    .select('id')
    .eq('id', parsed.data.trekId)
    .eq('status', 'published')
    .maybeSingle();
  if (!trek) return { status: 'error', fieldErrors: { trekId: t('operator.chooseTrek') }, values };

  const { error } = await supabase.from('batches').insert({
    operator_id: operator.id,
    trek_id: parsed.data.trekId,
    start_date: parsed.data.startDate,
    end_date: parsed.data.endDate,
    price_minor: parsed.data.priceRupees,
    currency: 'INR',
    seats_total: parsed.data.seatsTotal,
    seats_left: parsed.data.seatsTotal,
  });
  if (error) {
    console.error('createBatch failed', { code: error.code });
    return { status: 'error', message: databaseMessage(error, t('operator.saveFailed')), values };
  }

  updateTag(tags.batches);
  invalidateOperator(operator.slug);
  refresh();
  return { status: 'saved', message: t('operator.batchCreated'), savedAt: Date.now() };
}

export async function updateBatch(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = formFields(formData, ['batchId', 'priceRupees', 'seatsTotal', 'status'] as const);
  const ctx = await managedOperator(formData);
  if (!ctx) return { status: 'error', message: t('operator.saveFailed'), values };

  const parsed = batchUpdateSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const { supabase, operator } = ctx;
  // seats_left is recalculated by the guard_batch trigger from the seats already taken.
  const { data, error } = await supabase
    .from('batches')
    .update({ price_minor: parsed.data.priceRupees, seats_total: parsed.data.seatsTotal, status: parsed.data.status })
    .eq('id', parsed.data.batchId)
    .eq('operator_id', operator.id)
    .select('id');
  if (error || !data?.length) {
    return { status: 'error', message: error ? databaseMessage(error, t('operator.saveFailed')) : t('operator.saveFailed'), values };
  }

  updateTag(tags.batches);
  invalidateOperator(operator.slug);
  refresh();
  return { status: 'saved', message: t('operator.batchUpdated'), savedAt: Date.now() };
}

/** Completed verifies the trekker's logbook entry (and their review); no-show does not. */
export async function markCompletion(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const ctx = await managedOperator(formData);
  const bookingId = formData.get('bookingId');
  const status = formData.get('status');
  if (!ctx || typeof bookingId !== 'string' || (status !== 'completed' && status !== 'no_show')) {
    return { status: 'error', message: t('operator.saveFailed') };
  }
  const { supabase, operator } = ctx;
  const { data: booking } = await supabase.from('bookings').select('user_id').eq('id', bookingId).maybeSingle();
  const { error } = await supabase.rpc('set_booking_completion', { p_booking_id: bookingId, p_status: status });
  if (error) return { status: 'error', message: databaseMessage(error, t('operator.saveFailed')) };

  if (booking?.user_id) updateTag(profileTag(booking.user_id));
  invalidateOperator(operator.slug);
  refresh();
  return { status: 'saved', message: t('operatorBookings.marked'), savedAt: Date.now() };
}
