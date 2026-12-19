import { describe, expect, it } from 'vitest';
import { company, hasPlaceholders } from '@/lib/legal/company';
import { operatorTerms, privacyPolicy, refundPolicy, termsOfUse, type LegalDocument } from '@/lib/legal/content';

const text = (doc: LegalDocument) =>
  doc.sections.flatMap((s) => s.blocks.flatMap((b) => (typeof b === 'string' ? [b] : b.list))).join('\n');
const all = (c: typeof company) => [termsOfUse(c), privacyPolicy(c), refundPolicy(c), operatorTerms(c)].map(text).join('\n');

describe('hasPlaceholders', () => {
  it('is clear for the live business details, so no draft notice shows', () => {
    expect(hasPlaceholders()).toBe(false);
  });

  it('flags any detail still left as a "[...]" placeholder', () => {
    expect(hasPlaceholders({ ...company, address: '[Registered office address, India]' })).toBe(true);
  });
});

describe('legal pages', () => {
  it('name Trekkerz as the business, with no address or personal name while none is set', () => {
    const pages = all(company);
    expect(termsOfUse(company).sections[0].blocks[0]).toContain('between you and Trekkerz ("we", "us")');
    expect(pages).toContain('our grievance officer at grievance@trekkerz.in');
    expect(pages).not.toMatch(/null|undefined|, \(|Trekkerz, \(/);
  });

  it('show the registered entity, its address and the officer once they are set', () => {
    const registered = { ...company, legalName: 'Trekkerz Adventures Pvt Ltd', address: '1 Test Road, Hyderabad', grievanceOfficer: 'A. Officer' };
    const pages = all(registered);
    expect(termsOfUse(registered).sections[0].blocks[0]).toContain(
      'between you and Trekkerz Adventures Pvt Ltd, 1 Test Road, Hyderabad ("Trekkerz", "we", "us")',
    );
    expect(pages).toContain('our grievance officer, A. Officer (grievance@trekkerz.in)');
  });
});
