'use server';

import { refresh, updateTag } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { profileTag } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import {
  certificationFromForm,
  certificationSchema,
  deleteSchema,
  logEvidenceSchema,
  trekLogFromForm,
  trekLogSchema,
  type CertificationFormValues,
  type TrekLogFormValues,
} from '@/lib/validation/logbook';

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type LogFormState = {
  status: 'idle' | 'saved' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<keyof TrekLogFormValues, string>>;
  values?: TrekLogFormValues;
  /** Changes on every successful save so the form can remount empty. */
  savedAt?: number;
};

export type CertFormState = {
  status: 'idle' | 'saved' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<keyof CertificationFormValues, string>>;
  values?: CertificationFormValues;
  savedAt?: number;
};

export type SimpleState = { status: 'idle' | 'saved' | 'error'; message?: string; fieldErrors?: Partial<Record<string, string>> };

function firstErrors<K extends string>(issues: { path: PropertyKey[]; message: string }[]): Partial<Record<K, string>> {
  const errors: Partial<Record<K, string>> = {};
  for (const issue of issues) {
    const key = String(issue.path[0]) as K;
    errors[key] ??= issue.message;
  }
  return errors;
}

/** The browser uploads evidence straight to storage; make sure the file really is there. */
async function evidenceExists(supabase: Supabase, path: string): Promise<boolean> {
  const [folder, file] = path.split('/');
  const { data } = await supabase.storage.from('evidence').list(folder, { search: file, limit: 1 });
  return Boolean(data?.some((object) => object.name === file));
}

async function removeEvidence(supabase: Supabase, path: string | null | undefined) {
  if (!path) return;
  const { error } = await supabase.storage.from('evidence').remove([path]);
  if (error) console.error('Evidence cleanup failed', { message: error.message });
}

function invalidate(userId: string) {
  updateTag(profileTag(userId));
  refresh();
}

export async function addTrekLog(_prev: LogFormState, formData: FormData): Promise<LogFormState> {
  const submitted = trekLogFromForm(formData);
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('logbook.addFailed'), values: submitted };

  const parsed = trekLogSchema(user.id, new Date()).safeParse(submitted);
  if (!parsed.success) {
    return { status: 'error', fieldErrors: firstErrors(parsed.error.issues), values: submitted };
  }
  const log = parsed.data;
  const supabase = await createClient();

  if (log.evidencePath && !(await evidenceExists(supabase, log.evidencePath))) {
    return { status: 'error', fieldErrors: { evidencePath: t('logbook.evidenceMissing') }, values: submitted };
  }

  let maxAltitudeM = log.maxAltitudeM;
  if (log.trekId) {
    const { data: trek } = await supabase
      .from('treks')
      .select('max_altitude_m')
      .eq('id', log.trekId)
      .eq('status', 'published')
      .maybeSingle();
    if (!trek) return { status: 'error', fieldErrors: { trekId: t('validation.logTrek') }, values: submitted };
    maxAltitudeM ??= trek.max_altitude_m;
  }

  const pending = Boolean(log.evidencePath);
  const { error } = await supabase.from('trek_logs').insert({
    user_id: user.id,
    trek_id: log.trekId,
    custom_name: log.customName,
    start_date: log.startDate,
    end_date: log.endDate,
    max_altitude_m: maxAltitudeM,
    evidence_type: log.evidenceType,
    evidence_path: log.evidencePath,
    operator_id: log.operatorId,
    verification_status: pending ? 'pending' : 'self',
  });
  if (error) {
    console.error('Trek log insert failed', { code: error.code });
    return { status: 'error', message: databaseMessage(error, t('logbook.addFailed')), values: submitted };
  }

  invalidate(user.id);
  return { status: 'saved', message: t(pending ? 'logbook.addedPending' : 'logbook.added'), savedAt: Date.now() };
}

/** Attach evidence to a self-reported or rejected log and send it to the moderators. */
export async function attachLogEvidence(_prev: SimpleState, formData: FormData): Promise<SimpleState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('logbook.addFailed') };
  const parsed = logEvidenceSchema(user.id).safeParse({
    logId: formData.get('logId'),
    evidenceType: formData.get('evidenceType'),
    evidencePath: formData.get('evidencePath'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: firstErrors(parsed.error.issues) };

  const supabase = await createClient();
  if (!(await evidenceExists(supabase, parsed.data.evidencePath))) {
    return { status: 'error', fieldErrors: { evidencePath: t('logbook.evidenceMissing') } };
  }
  const { data: before } = await supabase
    .from('trek_logs')
    .select('evidence_path')
    .eq('id', parsed.data.logId)
    .eq('user_id', user.id)
    .maybeSingle();
  const { data, error } = await supabase
    .from('trek_logs')
    .update({
      evidence_type: parsed.data.evidenceType,
      evidence_path: parsed.data.evidencePath,
      verification_status: 'pending',
    })
    .eq('id', parsed.data.logId)
    .eq('user_id', user.id)
    .in('verification_status', ['self', 'rejected'])
    .select('id');
  if (error || !data?.length) {
    return { status: 'error', message: error ? databaseMessage(error, t('logbook.addFailed')) : t('logbook.addFailed') };
  }
  if (before?.evidence_path && before.evidence_path !== parsed.data.evidencePath) {
    await removeEvidence(supabase, before.evidence_path);
  }

  invalidate(user.id);
  return { status: 'saved', message: t('logbook.evidenceSent') };
}

export async function deleteTrekLog(_prev: SimpleState, formData: FormData): Promise<SimpleState> {
  const user = await getCurrentUser();
  const parsed = deleteSchema.safeParse({ id: formData.get('id') });
  if (!user || !parsed.success) return { status: 'error', message: t('logbook.deleteFailed') };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('trek_logs')
    .delete()
    .eq('id', parsed.data.id)
    .eq('user_id', user.id)
    .neq('verification_status', 'verified')
    .select('evidence_path');
  if (error || !data?.length) return { status: 'error', message: t('logbook.deleteFailed') };
  await removeEvidence(supabase, data[0].evidence_path);

  invalidate(user.id);
  return { status: 'saved' };
}

export async function addCertification(_prev: CertFormState, formData: FormData): Promise<CertFormState> {
  const submitted = certificationFromForm(formData);
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('logbook.certFailed'), values: submitted };

  const parsed = certificationSchema(user.id, new Date()).safeParse(submitted);
  if (!parsed.success) {
    return { status: 'error', fieldErrors: firstErrors(parsed.error.issues), values: submitted };
  }
  const supabase = await createClient();
  if (!(await evidenceExists(supabase, parsed.data.filePath))) {
    return { status: 'error', fieldErrors: { filePath: t('logbook.evidenceMissing') }, values: submitted };
  }

  const { error } = await supabase.from('certifications').insert({
    user_id: user.id,
    type: parsed.data.type,
    issuer: parsed.data.issuer,
    year: parsed.data.year,
    file_path: parsed.data.filePath,
    verification_status: 'pending',
  });
  if (error) {
    console.error('Certification insert failed', { code: error.code });
    return { status: 'error', message: databaseMessage(error, t('logbook.certFailed')), values: submitted };
  }

  invalidate(user.id);
  return { status: 'saved', message: t('logbook.certAdded'), savedAt: Date.now() };
}

export async function deleteCertification(_prev: SimpleState, formData: FormData): Promise<SimpleState> {
  const user = await getCurrentUser();
  const parsed = deleteSchema.safeParse({ id: formData.get('id') });
  if (!user || !parsed.success) return { status: 'error', message: t('logbook.deleteFailed') };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('certifications')
    .delete()
    .eq('id', parsed.data.id)
    .eq('user_id', user.id)
    .neq('verification_status', 'verified')
    .select('file_path');
  if (error || !data?.length) return { status: 'error', message: t('logbook.deleteFailed') };
  await removeEvidence(supabase, data[0].file_path);

  invalidate(user.id);
  return { status: 'saved' };
}
