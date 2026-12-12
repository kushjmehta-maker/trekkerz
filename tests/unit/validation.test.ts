import { describe, expect, it } from 'vitest';
import { emailSchema, otpSchema } from '@/lib/validation/auth';
import { profileSchema } from '@/lib/validation/profile';

const validProfile = {
  displayName: '  Asha  ',
  handle: 'Asha_Treks',
  homeCity: '',
  bio: '',
  fitnessLevel: '',
};

describe('profileSchema', () => {
  it('normalises input and turns empty optional fields into null', () => {
    const result = profileSchema.parse(validProfile);
    expect(result).toEqual({ displayName: 'Asha', handle: 'asha_treks', homeCity: null, bio: null, fitnessLevel: null });
  });

  it('coerces the fitness level', () => {
    expect(profileSchema.parse({ ...validProfile, fitnessLevel: '4' }).fitnessLevel).toBe(4);
  });

  it.each([
    ['handle', 'ab'],
    ['handle', 'has space'],
    ['handle', 'dash-ed'],
    ['displayName', '   '],
    ['fitnessLevel', '6'],
    ['bio', 'x'.repeat(1001)],
  ])('rejects invalid %s', (field, value) => {
    const result = profileSchema.safeParse({ ...validProfile, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe(field);
  });
});

describe('auth schemas', () => {
  it('normalises email and strips spaces from codes', () => {
    expect(emailSchema.parse({ email: ' Asha@Example.COM ' }).email).toBe('asha@example.com');
    expect(otpSchema.parse({ email: 'a@b.co', token: '123 456' }).token).toBe('123456');
  });

  it('rejects malformed input', () => {
    expect(emailSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);
    expect(otpSchema.safeParse({ email: 'a@b.co', token: '12ab56' }).success).toBe(false);
  });
});
