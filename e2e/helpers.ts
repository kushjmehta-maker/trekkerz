import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { test, type Page } from '@playwright/test';
import type { Database } from '../src/lib/supabase/database.types';

export type SeedUser = 'member' | 'trekker' | 'verified' | 'expert' | 'operator' | 'moderator' | 'admin';

const LABELS: Record<SeedUser, string> = {
  member: 'Member',
  trekker: 'Trekker',
  verified: 'Verified Trekker',
  expert: 'Trail Expert',
  operator: 'Operator admin',
  moderator: 'Moderator',
  admin: 'Admin',
};

/** Signs in with the development one-click login, then lands on `next`. */
export async function signIn(page: Page, user: SeedUser, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  const button = page.getByRole('button', { name: `Sign in as ${LABELS[user]}`, exact: true });
  // Production builds never render the dev login, so signed-in tests only run against `npm run dev`.
  test.skip((await button.count()) === 0, 'Dev login is off: run against `npm run dev` with DEV_LOGIN_ENABLED=true.');
  await button.click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

/** A database client acting as a seeded user, for cleanup through the same RLS rules users hit. */
export async function asUser(user: SeedUser): Promise<SupabaseClient<Database>> {
  const client = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email: `${user}@trekkerz.test`, password: process.env.SEED_USER_PASSWORD! });
  if (error) throw new Error(`Sign-in as ${user} failed: ${error.message}. Run npm run db:seed.`);
  return client;
}

export function isoDate(daysFromToday: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}
