import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

const PRIVATE_BUCKETS = ['evidence', 'gpx'] as const;

/**
 * Paths to delete from one of the user's storage folders. GPX files behind approved tracks stay,
 * because they are part of published trek pages; Storage's folder placeholders are skipped.
 */
export function filesToRemove(userId: string, names: readonly string[], keep: ReadonlySet<string>): string[] {
  return names
    .filter((name) => name && !name.startsWith('.'))
    .map((name) => `${userId}/${name}`)
    .filter((path) => !keep.has(path));
}

/**
 * Removes the user's private uploads (evidence, unpublished GPX). Storage objects can only be
 * deleted through the Storage API, so this runs as the user, before their account is deleted.
 */
export async function removePrivateFiles(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { data: published, error: tracksError } = await supabase
    .from('gpx_tracks')
    .select('storage_path')
    .eq('uploader_id', userId)
    .eq('verified', true);
  if (tracksError) return false;
  const keep = new Set((published ?? []).map((track) => track.storage_path));

  for (const bucket of PRIVATE_BUCKETS) {
    const { data: files, error } = await supabase.storage.from(bucket).list(userId, { limit: 1000 });
    if (error) return false;
    const paths = filesToRemove(userId, (files ?? []).map((file) => file.name), keep);
    if (paths.length === 0) continue;
    const { error: removeError } = await supabase.storage.from(bucket).remove(paths);
    if (removeError) return false;
  }
  return true;
}
