import { describe, expect, it } from 'vitest';
import { canAccessArea, isStaff, operatorIds, tierAtLeast, type RoleGrant } from '@/lib/auth/roles';
import { safeNextPath } from '@/lib/auth/redirect';

describe('tiers and roles', () => {
  it('orders tiers like the database enum', () => {
    expect(tierAtLeast('verified_trekker', 'trekker')).toBe(true);
    expect(tierAtLeast('trekker', 'verified_trekker')).toBe(false);
    expect(tierAtLeast('trail_expert', 'trail_expert')).toBe(true);
  });

  it('gates areas by staff role', () => {
    const operator: RoleGrant[] = [{ role: 'operator_admin', operator_id: 'op-1' }];
    const moderator: RoleGrant[] = [{ role: 'moderator', operator_id: null }];

    expect(canAccessArea(operator, 'operator')).toBe(true);
    expect(canAccessArea(operator, 'admin')).toBe(false);
    expect(canAccessArea(moderator, 'admin')).toBe(true);
    expect(canAccessArea(moderator, 'operator')).toBe(false);
    expect(canAccessArea([], 'admin')).toBe(false);
    expect(isStaff([{ role: 'admin', operator_id: null }])).toBe(true);
    expect(operatorIds(operator)).toEqual(['op-1']);
  });
});

describe('safeNextPath', () => {
  it('keeps same-origin paths with query and hash', () => {
    expect(safeNextPath('/account?tab=logbook#top')).toBe('/account?tab=logbook#top');
  });

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', 'account', '', null, 42])(
    'falls back for %s',
    (value) => {
      expect(safeNextPath(value)).toBe('/account');
    },
  );
});

describe('oauthProviders', () => {
  it('shows only the sign-in providers switched on, in a fixed order', async () => {
    const { oauthProviders } = await import('@/lib/env');
    const saved = { ...process.env };
    try {
      process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED = 'false';
      process.env.NEXT_PUBLIC_AUTH_APPLE_ENABLED = '';
      expect(oauthProviders()).toEqual([]);
      process.env.NEXT_PUBLIC_AUTH_APPLE_ENABLED = 'true';
      expect(oauthProviders()).toEqual(['apple']);
      process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED = 'true';
      expect(oauthProviders()).toEqual(['google', 'apple']);
    } finally {
      process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED = saved.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED;
      process.env.NEXT_PUBLIC_AUTH_APPLE_ENABLED = saved.NEXT_PUBLIC_AUTH_APPLE_ENABLED;
    }
  });
});
