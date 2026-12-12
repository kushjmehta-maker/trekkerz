import { createServerClient } from '@supabase/ssr';
import { io } from 'next/cache';
import { cookies } from 'next/headers';
import { supabasePublishableKey, supabaseUrl } from '@/lib/env';
import type { Database } from './database.types';

/** Per-request client acting as the signed-in user (RLS applies). Reads cookies, so callers must be dynamic. */
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase checks token expiry with Date.now(); keep that out of prerenders, where
  // Partial Prefetching can resolve cookies() early.
  await io();

  return createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}
