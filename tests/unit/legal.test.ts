import { describe, expect, it } from 'vitest';
import { company, hasPlaceholders } from '@/lib/legal/company';

describe('hasPlaceholders', () => {
  it('is clear for the live business details, so no draft notice shows', () => {
    expect(hasPlaceholders()).toBe(false);
  });

  it('flags any detail still left as a "[...]" placeholder', () => {
    expect(hasPlaceholders({ ...company, address: '[Registered office address, India]' })).toBe(true);
  });
});
