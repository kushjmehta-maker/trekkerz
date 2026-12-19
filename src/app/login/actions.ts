'use server';

import { redirect } from 'next/navigation';
import { DEV_USERS } from '@/lib/auth/dev-users';
import { safeNextPath } from '@/lib/auth/redirect';
import { devLoginEnabled, oauthProviders, siteUrl, type OAuthProvider } from '@/lib/env';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { emailSchema, otpSchema } from '@/lib/validation/auth';

export type LoginState = {
  step: 'email' | 'code';
  email: string;
  error?: string;
};

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
};

/** Two-step email sign-in: `intent=request` emails a code, `intent=verify` checks it, `intent=reset` starts over. */
export async function emailLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const intent = field(formData, 'intent');
  const next = safeNextPath(field(formData, 'next'));

  if (intent === 'reset') {
    return { step: 'email', email: '' };
  }

  if (intent === 'verify') {
    const email = field(formData, 'email');
    const parsed = otpSchema.safeParse({ email, token: field(formData, 'token') });
    if (!parsed.success) {
      return { step: 'code', email, error: parsed.error.issues[0].message };
    }
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      email: parsed.data.email,
      token: parsed.data.token,
      type: 'email',
    });
    if (error) {
      return { step: 'code', email, error: t('auth.invalidCode') };
    }
    redirect(next);
  }

  const email = field(formData, 'email');
  const parsed = emailSchema.safeParse({ email });
  if (!parsed.success) {
    return { step: 'email', email, error: parsed.error.issues[0].message };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    console.error('signInWithOtp failed', { code: error.code, status: error.status });
    const rateLimited = error.status === 429 || error.code === 'over_email_send_rate_limit';
    return { step: 'email', email, error: t(rateLimited ? 'auth.rateLimited' : 'auth.genericError') };
  }
  return { step: 'code', email: parsed.data.email };
}

/** "Continue with Google / Apple": starts the provider's sign-in, which returns to /auth/callback. */
export async function oauthLogin(formData: FormData) {
  const provider = field(formData, 'provider') as OAuthProvider;
  if (!oauthProviders().includes(provider)) {
    redirect('/login');
  }
  const next = safeNextPath(field(formData, 'next'));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
      // Let people with several Google accounts pick one instead of silently reusing the last.
      queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined,
    },
  });
  if (error || !data.url) {
    redirect('/login?error=oauth');
  }
  redirect(data.url);
}

/** Development only: password sign-in as a seeded test user (see supabase/seed). */
export async function devLogin(formData: FormData) {
  const password = process.env.SEED_USER_PASSWORD;
  if (!devLoginEnabled() || !password) {
    redirect('/login');
  }
  const user = DEV_USERS.find((u) => u.key === field(formData, 'user'));
  if (!user) {
    redirect('/login?error=dev');
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: user.email, password });
  if (error) {
    console.error('Dev login failed; re-run `npm run db:seed`.', { code: error.code });
    redirect('/login?error=dev');
  }
  redirect(safeNextPath(field(formData, 'next')));
}
