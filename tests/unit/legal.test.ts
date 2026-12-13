import { describe, expect, it } from 'vitest';
import { company, hasPlaceholders } from '@/lib/legal/company';

describe('hasPlaceholders', () => {
  it('flags the template details so the legal pages show a draft notice', () => {
    expect(hasPlaceholders()).toBe(true);
  });

  it('clears once every detail is filled in', () => {
    const filled = Object.fromEntries(
      Object.entries(company).map(([key, value]) => [key, typeof value === 'string' && value.startsWith('[') ? 'Filled in' : value]),
    ) as typeof company;
    expect(hasPlaceholders(filled)).toBe(false);
  });
});
