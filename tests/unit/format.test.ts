import { describe, expect, it } from 'vitest';
import { t } from '@/lib/i18n';
import { formatMonths, seasonOrder } from '@/lib/format';

describe('t', () => {
  it('fills placeholders and leaves unknown ones intact', () => {
    expect(t('trek.days', { count: 6 })).toBe('6 days');
    expect(t('auth.devSignInAs', {})).toBe('Sign in as {role}');
  });
});

describe('season months', () => {
  it('orders a winter season across the new year', () => {
    expect(seasonOrder([1, 2, 3, 12])).toEqual([12, 1, 2, 3]);
    expect(formatMonths([12, 1, 2, 3, 4])).toBe('Dec, Jan, Feb, Mar, Apr');
  });

  it('keeps split seasons starting after the longest gap', () => {
    expect(seasonOrder([9, 10, 5, 6])).toEqual([5, 6, 9, 10]);
    expect(seasonOrder([7, 8, 9])).toEqual([7, 8, 9]);
  });
});
