import { describe, expect, it } from 'vitest';
import { noticeEmail } from '@/lib/email/templates';
import { missingChecks, missingDocuments, onboardingSteps } from '@/lib/onboarding/rules';
import {
  approveApplicationSchema,
  documentSchema,
  parseOperatorChecks,
  partnerApplicationSchema,
  partnerSchema,
} from '@/lib/validation/onboarding';

const OP = '6f1c2d3e-4a5b-4c6d-8e7f-001122334455';
const FILE = '0a1b2c3d-4e5f-4a6b-8c7d-8e9f00112233';
const OTHER = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f22334455';

describe('verification requirements', () => {
  it('needs a tourism registration, a GST or business registration, and a leader certificate', () => {
    expect(missingDocuments([])).toEqual(['tourism_registration', 'identity', 'leader_certificate']);
    expect(missingDocuments(['tourism_registration', 'gst', 'insurance'])).toEqual(['leader_certificate']);
    expect(missingDocuments(['tourism_registration', 'business_registration', 'leader_certificate'])).toEqual([]);
  });

  it('lets staff verify only after the licence, identity and leader checks', () => {
    expect(missingChecks(['licence', 'insurance', 'track_record'])).toEqual(['identity', 'leaders']);
    expect(missingChecks(['leaders', 'identity', 'licence'])).toEqual([]);
  });

  const freshState = () => ({
    licenceInfo: 'Reg. no. 1234, UTDB',
    businessDetails: true,
    termsAccepted: false,
    documentKinds: [] as string[],
    safetyDisclosed: 0,
    safetyTotal: 8,
    upcomingDepartures: 0,
    verificationRequested: false,
    verified: false,
  });

  it('walks a new operator through the getting-started steps', () => {
    const fresh = onboardingSteps({
      licenceInfo: 'Reg. no. 1234, UTDB',
      businessDetails: true,
      termsAccepted: false,
      documentKinds: ['gst'],
      safetyDisclosed: 3,
      safetyTotal: 8,
      upcomingDepartures: 0,
      verificationRequested: false,
      verified: false,
    });
    expect(fresh.filter((s) => s.done).map((s) => s.step)).toEqual(['profile']);
    // A licence alone is not a complete profile: the registered business details are needed too.
    expect(onboardingSteps({ ...freshState(), businessDetails: false }).find((s) => s.step === 'profile')?.done).toBe(false);

    const ready = onboardingSteps({
      licenceInfo: 'Reg. no. 1234, UTDB',
      businessDetails: true,
      termsAccepted: true,
      documentKinds: ['tourism_registration', 'gst', 'leader_certificate'],
      safetyDisclosed: 8,
      safetyTotal: 8,
      upcomingDepartures: 2,
      verificationRequested: true,
      verified: false,
    });
    expect(ready.every((s) => s.done)).toBe(true);
  });
});

describe('verification documents', () => {
  const doc = { operatorId: OP, kind: 'gst', path: `${OP}/${FILE}.pdf`, fileName: 'gst.pdf' };

  it('accepts a file in the operator folder', () => {
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  it("rejects files in another operator's folder, odd extensions and unknown kinds", () => {
    expect(documentSchema.safeParse({ ...doc, path: `${OTHER}/${FILE}.pdf` }).success).toBe(false);
    expect(documentSchema.safeParse({ ...doc, path: `${OP}/${FILE}.exe` }).success).toBe(false);
    expect(documentSchema.safeParse({ ...doc, path: `${OP}/../${FILE}.pdf` }).success).toBe(false);
    expect(documentSchema.safeParse({ ...doc, kind: 'selfie' }).success).toBe(false);
  });
});

describe('admin checklist form', () => {
  it('reads ticks and notes for every check', () => {
    const form = new FormData();
    form.set('operatorId', OP);
    form.set('check_licence', 'on');
    form.set('note_licence', '  UTDB/1234 matches  ');
    form.set('note_identity', 'not checked yet');
    const parsed = parseOperatorChecks(form)!;
    expect(parsed.operatorId).toBe(OP);
    expect(parsed.checks.find((c) => c.key === 'licence')).toEqual({ key: 'licence', ticked: true, note: 'UTDB/1234 matches' });
    expect(parsed.checks.find((c) => c.key === 'identity')).toEqual({ key: 'identity', ticked: false, note: 'not checked yet' });
    expect(parsed.checks.find((c) => c.key === 'leaders')).toEqual({ key: 'leaders', ticked: false, note: null });
  });

  it('rejects a missing operator or an overlong note', () => {
    expect(parseOperatorChecks(new FormData())).toBeNull();
    const form = new FormData();
    form.set('operatorId', OP);
    form.set('note_leaders', 'x'.repeat(501));
    expect(parseOperatorChecks(form)).toBeNull();
  });
});

describe('gear shop applications', () => {
  const application = {
    name: 'Manali Rentals',
    city: 'Manali',
    type: 'rental',
    regionId: '',
    website: '',
    mapsUrl: 'https://maps.app.goo.gl/abc',
    contactName: 'Shop Owner',
    contactEmail: 'shop@test.example',
    contactPhone: '+91 98765 43210',
    registrationInfo: 'GSTIN 02ABCDE1234F1Z5',
    description: '',
  };

  it('accepts an application with a Google Maps link', () => {
    const parsed = partnerApplicationSchema.parse(application);
    expect(parsed.website).toBeNull();
    expect(parsed.regionId).toBeNull();
  });

  it('needs a website or Maps link, a phone number and a registration', () => {
    expect(partnerApplicationSchema.safeParse({ ...application, mapsUrl: '' }).success).toBe(false);
    expect(partnerApplicationSchema.safeParse({ ...application, contactPhone: '12' }).success).toBe(false);
    expect(partnerApplicationSchema.safeParse({ ...application, registrationInfo: '' }).success).toBe(false);
  });

  const approval = {
    applicationId: FILE,
    name: 'Manali Rentals',
    city: 'Manali',
    type: 'rental',
    url: 'https://maps.app.goo.gl/abc',
    affiliateCode: '',
    regionId: '',
    lat: '32.2432',
    lon: '77.1892',
    checks: ['registration', 'shop'],
    note: '',
  };

  it('approves only with the registration and shop checks', () => {
    expect(approveApplicationSchema.safeParse(approval).success).toBe(true);
    expect(approveApplicationSchema.safeParse({ ...approval, checks: ['registration', 'listing'] }).success).toBe(false);
  });

  it('needs a location for rental shops, and both coordinates or neither', () => {
    expect(approveApplicationSchema.safeParse({ ...approval, lat: '', lon: '' }).success).toBe(false);
    expect(approveApplicationSchema.safeParse({ ...approval, lon: '' }).success).toBe(false);
    expect(partnerSchema.safeParse({ ...approval, partnerId: '', active: 'on', type: 'retail', lat: '', lon: '' }).success).toBe(true);
  });
});

describe('notice emails', () => {
  it('escapes business-supplied text in the HTML version', () => {
    const email = noticeEmail({
      subject: 'New gear shop application',
      title: 'New gear shop application',
      rows: [['Shop', '<script>alert(1)</script> & Co']],
      paragraphs: ['Review it.'],
    });
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Co');
    expect(email.html).not.toContain('<script>');
    expect(email.text).toContain('Shop: <script>alert(1)</script> & Co');
  });
});
