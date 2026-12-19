// NEXT_PUBLIC_* values must be read with literal property access so Next can inline them.

function required(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local.`);
  }
  return value;
}

export const supabaseUrl = () => required(process.env.NEXT_PUBLIC_SUPABASE_URL, 'NEXT_PUBLIC_SUPABASE_URL');

export const supabasePublishableKey = () =>
  required(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/** MapLibre style JSON. Defaults to OpenFreeMap (OpenStreetMap data, no API key). */
export const mapStyleUrl = () =>
  process.env.NEXT_PUBLIC_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty';

export const OAUTH_PROVIDERS = ['google', 'apple'] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

/**
 * Social sign-in buttons that are switched on. Each provider must also be enabled (with its
 * client ID and secret) in Supabase > Authentication > Sign In / Providers.
 */
export const oauthProviders = (): OAuthProvider[] =>
  OAUTH_PROVIDERS.filter((provider) =>
    provider === 'google'
      ? process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === 'true'
      : process.env.NEXT_PUBLIC_AUTH_APPLE_ENABLED === 'true',
  );

/** Password sign-in as seeded test users; never available in production builds. */
export const devLoginEnabled = () =>
  process.env.NODE_ENV !== 'production' && process.env.DEV_LOGIN_ENABLED === 'true';
