import { DOMParser } from '@xmldom/xmldom';
import type { SupabaseClient } from '@supabase/supabase-js';
import { t } from '@/lib/i18n';
import type { Database } from '@/lib/supabase/database.types';
import {
  distanceToLineKm,
  GPX_MAX_BYTES,
  GPX_MAX_START_DISTANCE_KM,
  GpxError,
  parseGpx,
  toStoredGeoJson,
} from './parse';

type Supabase = SupabaseClient<Database>;
const PATH = /^([0-9a-f-]{36})\/[0-9a-f-]{36}\.gpx$/;

export type ValidatedGpx = { path: string; geojson: ReturnType<typeof toStoredGeoJson> };

/**
 * Re-reads a GPX file the user uploaded to their own storage folder and validates it on the
 * server. The browser preview is never trusted.
 */
export async function validateUploadedGpx(options: {
  supabase: Supabase;
  userId: string;
  path: string;
  start: [number, number] | null;
}): Promise<ValidatedGpx | { error: string }> {
  const match = PATH.exec(options.path);
  if (!match || match[1] !== options.userId) return { error: t('contribute.gpxUploadFailed') };

  const { data: file, error } = await options.supabase.storage.from('gpx').download(options.path);
  if (error || !file) return { error: t('contribute.gpxUploadFailed') };
  if (file.size > GPX_MAX_BYTES) return { error: t('contribute.gpxTooLarge') };

  let parsed;
  try {
    parsed = parseGpx(await file.text(), DOMParser);
  } catch (e) {
    return { error: e instanceof GpxError ? e.message : t('contribute.gpxUploadFailed') };
  }
  if (options.start && distanceToLineKm(options.start, parsed.coords) > GPX_MAX_START_DISTANCE_KM) {
    return { error: t('validation.gpxNearStart', { km: GPX_MAX_START_DISTANCE_KM }) };
  }
  return { path: options.path, geojson: toStoredGeoJson(parsed) };
}

/** Records a validated upload as an unverified track; a reviewer verifies it on approval. */
export async function insertGpxTrack(supabase: Supabase, userId: string, trekId: string, gpx: ValidatedGpx) {
  const { data, error } = await supabase
    .from('gpx_tracks')
    .insert({ trek_id: trekId, uploader_id: userId, storage_path: gpx.path, geojson: gpx.geojson, verified: false })
    .select('id')
    .single();
  if (error || !data) {
    console.error('insertGpxTrack failed', { code: error?.code });
    return null;
  }
  return data.id;
}
