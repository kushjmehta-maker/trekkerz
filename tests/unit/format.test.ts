import { describe, expect, it } from 'vitest';
import { t } from '@/lib/i18n';
import { formatDateRange, formatMonths, seasonOrder } from '@/lib/format';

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

describe('formatDateRange', () => {
  it('shares the month and year when they match', () => {
    const plain = (s: string) => s.replace(/[\u2009\u202f]/g, ' ');
    expect(plain(formatDateRange('2025-06-10', '2025-06-14'))).toBe('10–14 Jun 2025');
    expect(plain(formatDateRange('2025-05-28', '2025-06-02'))).toBe('28 May – 2 Jun 2025');
    expect(plain(formatDateRange('2024-12-20', '2025-01-05'))).toBe('20 Dec 2024 – 5 Jan 2025');
    expect(plain(formatDateRange('2025-03-01', '2025-03-01'))).toBe('1 Mar 2025');
  });
});
