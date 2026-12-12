'use server';

import { refresh } from 'next/cache';
import { tierAtLeast } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { databaseMessage } from '@/lib/data/errors';
import { insertGpxTrack, validateUploadedGpx } from '@/lib/gpx/register';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { buildRevisionDiff, contentToColumns, daysToRows, isEmptyDiff } from '@/lib/treks/revisions';
import { newTrekSchema, revisionSchema, trekContentFromForm } from '@/lib/validation/trek-content';

export type ContributeFormState = {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Echoed on error so React's form reset keeps what the user entered. */
  values?: Record<string, unknown>;
};

function issuesToErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0] ?? 'form')] ??= issue.message;
  return errors;
}

async function requireVerifiedTrekker() {
  const user = await getCurrentUser();
  return user && tierAtLeast(user.profile.tier, 'verified_trekker') ? user : null;
}

export async function proposeRevision(_prev: ContributeFormState, formData: FormData): Promise<ContributeFormState> {
  const values = trekContentFromForm(formData, ['trekId', 'note']);
  const user = await requireVerifiedTrekker();
  if (!user) return { status: 'error', message: t('contribute.verifiedOnly'), values };

  const parsed = revisionSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: issuesToErrors(parsed.error.issues), values };
  const input = parsed.data;

  // Read the live row, not the page cache, so the diff is exact.
  const supabase = await createClient();
  const { data: trek } = await supabase
    .from('treks')
    .select(
      `id, status, updated_at, start_lnglat, summary, difficulty, max_altitude_m, distance_km, best_months,
       start_point_name, permits_text, access_text, medical_help_text, network_text, safety_notes,
       trek_days(day_number, title, distance_km, start_alt_m, end_alt_m, description)`,
    )
    .eq('id', input.trekId)
    .maybeSingle();
  if (!trek || trek.status !== 'published') return { status: 'error', message: t('community.failed'), values };

  const currentDays = [...trek.trek_days].sort((a, b) => a.day_number - b.day_number);
  const diff = buildRevisionDiff(trek, currentDays, contentToColumns(input), daysToRows(input.days));
  if (isEmptyDiff(diff) && !input.gpxPath) return { status: 'error', message: t('validation.noChanges'), values };

  let gpxTrackId: string | null = null;
  if (input.gpxPath) {
    const start = Array.isArray(trek.start_lnglat) ? (trek.start_lnglat as [number, number]) : null;
    const gpx = await validateUploadedGpx({ supabase, userId: user.id, path: input.gpxPath, start });
    if ('error' in gpx) return { status: 'error', fieldErrors: { gpxPath: gpx.error }, values };
    gpxTrackId = await insertGpxTrack(supabase, user.id, trek.id, gpx);
    if (!gpxTrackId) return { status: 'error', fieldErrors: { gpxPath: t('contribute.gpxUploadFailed') }, values };
  }

  const { error } = await supabase.from('trek_revisions').insert({
    trek_id: trek.id,
    editor_id: user.id,
    diff,
    note: input.note,
    gpx_track_id: gpxTrackId,
    base_updated_at: trek.updated_at,
  });
  if (error) {
    console.error('proposeRevision failed', { code: error.code });
    if (gpxTrackId) await supabase.from('gpx_tracks').delete().eq('id', gpxTrackId);
    return { status: 'error', message: databaseMessage(error), values };
  }
  refresh();
  return { status: 'success', message: t('contribute.editSubmitted') };
}

export async function createTrekDraft(_prev: ContributeFormState, formData: FormData): Promise<ContributeFormState> {
  const values = trekContentFromForm(formData, ['name', 'regionId', 'startLat', 'startLng']);
  const user = await requireVerifiedTrekker();
  if (!user) return { status: 'error', message: t('contribute.verifiedOnly'), values };

  const parsed = newTrekSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: issuesToErrors(parsed.error.issues), values };
  const input = parsed.data;
  if ((input.startLat == null) !== (input.startLng == null)) {
    return { status: 'error', fieldErrors: { startLat: t('validation.coordinates') }, values };
  }
  const start: [number, number] | null =
    input.startLat != null && input.startLng != null ? [input.startLng, input.startLat] : null;

  const supabase = await createClient();
  // Validate the GPX before creating anything, so a bad file never leaves a half-made draft.
  const gpx = input.gpxPath
    ? await validateUploadedGpx({ supabase, userId: user.id, path: input.gpxPath, start })
    : null;
  if (gpx && 'error' in gpx) return { status: 'error', fieldErrors: { gpxPath: gpx.error }, values };

  const { data, error } = await supabase.rpc('create_trek_draft', {
    p_trek: {
      ...contentToColumns(input),
      name: input.name,
      region_id: input.regionId,
      start_lat: input.startLat,
      start_lng: input.startLng,
    },
    p_days: daysToRows(input.days),
  });
  if (error || !data) {
    console.error('createTrekDraft failed', { code: error?.code });
    return { status: 'error', message: error ? databaseMessage(error) : t('community.failed'), values };
  }

  if (gpx) {
    const trekId = (data as { id: string }).id;
    if (!(await insertGpxTrack(supabase, user.id, trekId, gpx))) {
      return { status: 'success', message: `${t('contribute.draftSubmitted')} ${t('contribute.gpxUploadFailed')}` };
    }
  }
  refresh();
  return { status: 'success', message: t('contribute.draftSubmitted') };
}
