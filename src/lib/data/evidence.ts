import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Short-lived signed URLs for private evidence files. Storage policies only allow the owner and
 * moderators, so other users get nothing back.
 */
export async function signEvidenceUrls(supabase: SupabaseClient<Database>, paths: Array<string | null>) {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return new Map<string, string>();
  const { data } = await supabase.storage.from('evidence').createSignedUrls(unique, 600);
  return new Map((data ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl]] : [])));
}
