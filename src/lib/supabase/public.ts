import { createClient } from '@supabase/supabase-js';
import { supabasePublishableKey, supabaseUrl } from '@/lib/env';
import type { Database } from './database.types';

/**
 * Anonymous client with no cookies, for public data inside `'use cache'` functions.
 * It sees exactly what a signed-out visitor sees under RLS.
 */
export function createPublicClient() {
  return createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
