import { describe, expect, it } from 'vitest';
import { filesToRemove } from '@/lib/account/deletion';
import { deleteAccountSchema } from '@/lib/validation/profile';

describe('account deletion', () => {
  it('requires DELETE to be typed, in any case', () => {
    expect(deleteAccountSchema.safeParse({ confirm: ' delete ' }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirm: 'DELETE ME' }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirm: null }).success).toBe(false);
  });

  it('removes private uploads but keeps GPX files behind published tracks', () => {
    const keep = new Set(['u1/approved.gpx']);
    expect(filesToRemove('u1', ['approved.gpx', 'pending.gpx', 'certificate.pdf', '.emptyFolderPlaceholder'], keep)).toEqual([
      'u1/pending.gpx',
      'u1/certificate.pdf',
    ]);
  });
});
