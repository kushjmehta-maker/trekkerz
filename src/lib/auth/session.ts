import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type { RoleGrant, Tier } from './roles';

export interface CurrentUser {
  id: string;
  email: string | null;
  profile: {
    handle: string;
    display_name: string;
    home_city: string | null;
    bio: string | null;
    avatar_url: string | null;
    fitness_level: number | null;
    tier: Tier;
  };
  roles: RoleGrant[];
}

/** The signed-in user with profile and staff roles, or null. Deduplicated per request. Reads cookies. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;

  const [profileResult, rolesResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('handle, display_name, home_city, bio, avatar_url, fitness_level, tier')
      .eq('user_id', claims.sub)
      .maybeSingle(),
    supabase.from('user_roles').select('role, operator_id').eq('user_id', claims.sub),
  ]);
  if (!profileResult.data) return null;

  return {
    id: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : null,
    profile: profileResult.data,
    roles: rolesResult.data ?? [],
  };
});

/** Redirects to /login (returning to `nextPath`) when nobody is signed in. */
export async function requireUser(nextPath: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}
