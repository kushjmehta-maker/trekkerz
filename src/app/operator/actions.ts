'use server';

import { refresh, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { canManageOperator } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { formatDate } from '@/lib/format';
import { profileTag, tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { bookingMethodOptions } from '@/lib/booking/cta';
import { OPERATOR_TERMS_VERSION } from '@/lib/legal/operator-terms-version.mts';
import { notifyBookingLinkChanged, notifyLicenceChanged, notifyOperatorRegistered, notifyVerificationRequested } from '@/lib/onboarding/notify';
import { onlineBookingEnabled } from '@/lib/payments/config';
import { createClient } from '@/lib/supabase/server';
import { formFields } from '@/lib/validation/community';
import { documentSchema } from '@/lib/validation/onboarding';
import {
  BATCH_FIELDS,
  batchSchema,
  batchUpdateSchema,
  BOOKING_METHOD_FIELDS,
  bookingMethodSchema,
  OPERATOR_PROFILE_FIELDS,
  operatorProfileSchema,
  operatorRegistrationSchema,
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

/**
 * A departure's own link takes precedence over the operator's booking page, so staff hear about
 * it like they do about the operator's link (listed companies only).
 */
async function notifyDepartureLink(
  supabase: Awaited<ReturnType<typeof createClient>>,
  operatorId: string,
  batchId: string,
  url: string,
) {
  const [{ data: op }, { data: batch }] = await Promise.all([
    supabase.from('operators').select('name, listed, booking_method, contact_email').eq('id', operatorId).single(),
    supabase.from('batches').select('start_date, treks(name)').eq('id', batchId).single(),
  ]);
  if (!op?.listed) return;
  await notifyBookingLinkChanged({
    name: op.name,
    method: op.booking_method,
    url,
    contactEmail: op.contact_email,
    departure: batch ? `${batch.treks?.name ?? ''}, ${formatDate(batch.start_date)}` : undefined,
  });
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

  const parsed = operatorRegistrationSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('register_operator', {
    p_name: parsed.data.name,
    p_description: parsed.data.description ?? '',
    p_website: parsed.data.website ?? '',
    p_licence_info: parsed.data.licenceInfo,
    p_contact_email: parsed.data.contactEmail,
    p_region_ids: parsed.data.regionIds,
    p_legal_name: parsed.data.legalName,
    p_business_address: parsed.data.businessAddress,
    p_contact_phone: parsed.data.contactPhone,
    p_terms_version: OPERATOR_TERMS_VERSION,
  });
  if (error) {
    console.error('register_operator failed', { code: error.code });
    return { status: 'error', message: databaseMessage(error, t('operator.saveFailed')), values };
  }
  const { id } = data as { id: string };
  await notifyOperatorRegistered({
    operatorId: id,
    name: parsed.data.name,
    licenceInfo: parsed.data.licenceInfo,
    contactEmail: parsed.data.contactEmail,
    website: parsed.data.website,
    legalName: parsed.data.legalName,
    businessAddress: parsed.data.businessAddress,
    contactPhone: parsed.data.contactPhone,
    registrantEmail: user.email ?? null,
  });
  redirect(`/operator/${id}/verification?registered=1`);
}

export async function updateOperatorProfile(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = profileValues(formData);
  const ctx = await managedOperator(formData);
  if (!ctx) return { status: 'error', message: t('operator.saveFailed'), values };

  const parsed = operatorProfileSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const { supabase, operator } = ctx;
  const { data: before } = await supabase.from('operators').select('name, licence_info, legal_name, verified').eq('id', operator.id).single();
  const { data, error } = await supabase
    .from('operators')
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
      website: parsed.data.website,
      licence_info: parsed.data.licenceInfo,
      contact_email: parsed.data.contactEmail,
      legal_name: parsed.data.legalName,
      business_address: parsed.data.businessAddress,
      contact_phone: parsed.data.contactPhone,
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

  if (parsed.data.acceptTerms) {
    const { error: termsError } = await supabase.rpc('accept_operator_terms', {
      p_operator_id: operator.id,
      p_terms_version: OPERATOR_TERMS_VERSION,
    });
    if (termsError) return { status: 'error', message: databaseMessage(termsError, t('operator.saveFailed')), values };
  }

  // The database removes the Verified badge when the licence or a name changes; tell staff to re-check.
  if (
    before?.verified &&
    (before.licence_info !== parsed.data.licenceInfo || before.name !== parsed.data.name || before.legal_name !== parsed.data.legalName)
  ) {
    await notifyLicenceChanged({ name: parsed.data.name, licenceInfo: parsed.data.licenceInfo, contactEmail: parsed.data.contactEmail });
  }

  invalidateOperator(operator.slug);
  refresh();
  return { status: 'saved', message: t('operator.saved'), savedAt: Date.now() };
}

/** How trekkers book this operator: its own website, contacting it, or Trekkerz (payments on). */
export async function updateBookingMethod(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = formFields(formData, BOOKING_METHOD_FIELDS);
  const ctx = await managedOperator(formData);
  if (!ctx) return { status: 'error', message: t('operator.saveFailed'), values };

  const parsed = bookingMethodSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const { supabase, operator } = ctx;
  const { data: before } = await supabase
    .from('operators')
    .select('name, booking_method, booking_url, listed, contact_email')
    .eq('id', operator.id)
    .single();
  if (!before || !bookingMethodOptions(onlineBookingEnabled(), before.booking_method).includes(parsed.data.bookingMethod)) {
    return { status: 'error', fieldErrors: { bookingMethod: t('bookingMethod.unavailable') }, values };
  }
  const { data, error } = await supabase
    .from('operators')
    .update({ booking_method: parsed.data.bookingMethod, booking_url: parsed.data.bookingUrl })
    .eq('id', operator.id)
    .select('id');
  if (error || !data?.length) {
    return { status: 'error', message: error ? databaseMessage(error, t('operator.saveFailed')) : t('operator.saveFailed'), values };
  }

  // Where trekkers are sent matters: staff get a note whenever a listed company changes it.
  if (before.listed && (before.booking_method !== parsed.data.bookingMethod || before.booking_url !== parsed.data.bookingUrl)) {
    await notifyBookingLinkChanged({
      name: before.name,
      method: parsed.data.bookingMethod,
      url: parsed.data.bookingUrl,
      contactEmail: before.contact_email,
    });
  }

  updateTag(tags.batches);
  invalidateOperator(operator.slug);
  refresh();
  return { status: 'saved', message: t('operator.saved'), values, savedAt: Date.now() };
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

  const { data: created, error } = await supabase
    .from('batches')
    .insert({
      operator_id: operator.id,
      trek_id: parsed.data.trekId,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate,
      price_minor: parsed.data.priceRupees,
      currency: 'INR',
      seats_total: parsed.data.seatsTotal,
      seats_left: parsed.data.seatsTotal,
      booking_url: parsed.data.bookingUrl,
    })
    .select('id')
    .single();
  if (error || !created) {
    console.error('createBatch failed', { code: error?.code });
    return { status: 'error', message: error ? databaseMessage(error, t('operator.saveFailed')) : t('operator.saveFailed'), values };
  }
  if (parsed.data.bookingUrl) await notifyDepartureLink(supabase, operator.id, created.id, parsed.data.bookingUrl);

  updateTag(tags.batches);
  invalidateOperator(operator.slug);
  refresh();
  return { status: 'saved', message: t('operator.batchCreated'), savedAt: Date.now() };
}

export async function updateBatch(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = formFields(formData, ['batchId', 'priceRupees', 'seatsTotal', 'status', 'bookingUrl'] as const);
  const ctx = await managedOperator(formData);
  if (!ctx) return { status: 'error', message: t('operator.saveFailed'), values };

  const parsed = batchUpdateSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues), values };

  const { supabase, operator } = ctx;
  const { data: before } = await supabase.from('batches').select('booking_url').eq('id', parsed.data.batchId).eq('operator_id', operator.id).maybeSingle();
  // seats_left is recalculated by the guard_batch trigger from the seats already taken.
  const { data, error } = await supabase
    .from('batches')
    .update({
      price_minor: parsed.data.priceRupees,
      seats_total: parsed.data.seatsTotal,
      status: parsed.data.status,
      booking_url: parsed.data.bookingUrl,
    })
    .eq('id', parsed.data.batchId)
    .eq('operator_id', operator.id)
    .select('id');
  if (error || !data?.length) {
    return { status: 'error', message: error ? databaseMessage(error, t('operator.saveFailed')) : t('operator.saveFailed'), values };
  }

  if (parsed.data.bookingUrl && parsed.data.bookingUrl !== before?.booking_url) {
    await notifyDepartureLink(supabase, operator.id, parsed.data.batchId, parsed.data.bookingUrl);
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

// ---------------------------------------------------------------------------------------------
// Verification documents

const DOCUMENTS_BUCKET = 'operator-documents';

/**
 * Records a document the browser has already uploaded to `<operatorId>/<uuid>.<ext>`. The file
 * must really be there; if saving the record fails, the file is removed again.
 */
export async function addOperatorDocument(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const values = formFields(formData, ['operatorId', 'kind', 'path', 'fileName'] as const);
  const ctx = await managedOperator(formData);
  const parsed = documentSchema.safeParse(values);
  if (!ctx || !parsed.success || parsed.data.operatorId !== ctx.operator.id) {
    return { status: 'error', message: parsed.success ? t('operator.saveFailed') : parsed.error.issues[0]?.message };
  }
  const { supabase, operator } = ctx;
  const [folder, file] = parsed.data.path.split('/');
  const { data: listing } = await supabase.storage.from(DOCUMENTS_BUCKET).list(folder, { search: file, limit: 1 });
  if (!listing?.some((object) => object.name === file)) return { status: 'error', message: t('operatorDocs.uploadFailed') };

  const { error } = await supabase.from('operator_documents').insert({
    operator_id: operator.id,
    kind: parsed.data.kind,
    file_path: parsed.data.path,
    file_name: parsed.data.fileName,
  });
  if (error) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([parsed.data.path]);
    return { status: 'error', message: databaseMessage(error, t('operatorDocs.uploadFailed')) };
  }
  refresh();
  return { status: 'saved', message: t('operatorDocs.uploaded', { name: parsed.data.fileName }), savedAt: Date.now() };
}

/** Operators can remove documents until they are verified; RLS and storage policies enforce it. */
export async function removeOperatorDocument(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const ctx = await managedOperator(formData);
  const documentId = formData.get('documentId');
  if (!ctx || typeof documentId !== 'string') return { status: 'error', message: t('operator.saveFailed') };
  const { supabase, operator } = ctx;
  const { data, error } = await supabase
    .from('operator_documents')
    .delete()
    .eq('id', documentId)
    .eq('operator_id', operator.id)
    .select('file_path');
  if (error || !data?.length) return { status: 'error', message: t('operator.saveFailed') };
  const { error: storageError } = await supabase.storage.from(DOCUMENTS_BUCKET).remove(data.map((d) => d.file_path));
  if (storageError) console.error('Document file cleanup failed', { message: storageError.message });
  refresh();
  return { status: 'saved', message: t('operatorDocs.removed'), savedAt: Date.now() };
}

export async function requestVerification(_prev: OperatorFormState, formData: FormData): Promise<OperatorFormState> {
  const ctx = await managedOperator(formData);
  if (!ctx) return { status: 'error', message: t('operator.saveFailed') };
  const { supabase, operator } = ctx;
  const { data, error } = await supabase.rpc('request_operator_verification', { p_operator_id: operator.id });
  if (error) return { status: 'error', message: databaseMessage(error, t('operator.saveFailed')) };

  if ((data as { new?: boolean } | null)?.new) {
    const [{ data: details }, { count }] = await Promise.all([
      supabase.from('operators').select('name, licence_info, contact_email').eq('id', operator.id).single(),
      supabase.from('operator_documents').select('id', { count: 'exact', head: true }).eq('operator_id', operator.id),
    ]);
    await notifyVerificationRequested({
      name: details?.name ?? operator.slug,
      licenceInfo: details?.licence_info ?? null,
      contactEmail: details?.contact_email ?? null,
      documents: count ?? 0,
    });
  }
  refresh();
  return { status: 'saved', message: t('operatorDocs.requested'), savedAt: Date.now() };
}
