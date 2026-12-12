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
