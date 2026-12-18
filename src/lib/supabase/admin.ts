import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { supabaseUrl } from '@/lib/env';
import type { Database } from './database.types';

/**
 * Secret-key client that bypasses RLS. Only for payment confirmation and webhooks (after the
 * provider's signature has been verified) and for recording outbound clicks with server-computed
 * visitor hashes. Returns null when the key is not configured.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient<Database>(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
