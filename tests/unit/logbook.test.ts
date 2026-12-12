import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { earnedBadges, EMPTY_COUNTS } from '@/lib/logbook/badges';
import { buildTrekCv } from '@/lib/logbook/cv-pdf';
import { isWinAnsi, toWinAnsi } from '@/lib/logbook/pdf-text';
import { daysBetween, logbookStats, sortByRecent, type LogbookEntry } from '@/lib/logbook/stats';
import { certificationSchema, logEvidenceSchema, trekLogFromForm, trekLogSchema } from '@/lib/validation/logbook';

const USER = '9ace2ed5-825b-45d2-b666-789c157e68a1';
const FILE = `${USER}/0601529a-0269-4cf8-8b43-91faa12f69ea.pdf`;
const TREK = '55609f5a-2deb-46a9-b123-d7fd92016d2d';
const NOW = new Date('2026-06-15T10:00:00Z');

const entry = (over: Partial<LogbookEntry>): LogbookEntry => ({
  id: 'x',
  trekSlug: 'kedarkantha',
  name: 'Kedarkantha',
  regionName: 'Uttarakhand',
  startDate: '2024-12-20',
  endDate: '2024-12-25',
  maxAltitudeM: 3810,
  status: 'verified',
  evidenceType: 'certificate',
  ...over,
});

describe('logbook stats', () => {
  it('counts calendar days inclusively and rejects reversed ranges', () => {
    expect(daysBetween('2024-12-20', '2024-12-25')).toBe(6);
    expect(daysBetween('2025-03-01', '2025-03-01')).toBe(1);
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(3);
    expect(daysBetween('2025-01-02', '2025-01-01')).toBe(0);
  });

  it('ignores rejected logs and lists distinct regions', () => {
    const stats = logbookStats([
      entry({}),
      entry({ regionName: 'Himachal Pradesh', status: 'self', maxAltitudeM: 4250, startDate: '2025-06-10', endDate: '2025-06-14' }),
      entry({ status: 'rejected', maxAltitudeM: 6000, regionName: 'Ladakh' }),
      entry({ trekSlug: null, regionName: null, status: 'pending', maxAltitudeM: null }),
    ]);
    expect(stats).toEqual({
      treks: 3,
      verifiedTreks: 1,
      daysOnTrail: 6 + 5 + 6,
      regions: ['Himachal Pradesh', 'Uttarakhand'],
      highestAltitudeM: 4250,
    });
    expect(logbookStats([]).highestAltitudeM).toBeNull();
  });

  it('sorts most recent first', () => {
    const sorted = sortByRecent([entry({ id: 'a', startDate: '2023-01-01' }), entry({ id: 'b', startDate: '2025-01-01' })]);
    expect(sorted.map((e) => e.id)).toEqual(['b', 'a']);
  });
});

describe('badges', () => {
  it('rewards contributions and verified experience, never altitude', () => {
    expect(earnedBadges({ counts: EMPTY_COUNTS, verifiedTreks: 2, verifiedCertTypes: ['other'] })).toEqual([]);
    expect(
      earnedBadges({
        counts: { ...EMPTY_COUNTS, publishedPages: 1, approvedEdits: 2, verifiedGpx: 1, acceptedAnswers: 1, conditionReports: 3 },
        verifiedTreks: 3,
        verifiedCertTypes: ['bmc'],
      }),
    ).toEqual(['pathfinder', 'trail_editor', 'cartographer', 'helpful_guide', 'trail_reporter', 'verified_three', 'course_certified']);
    expect(earnedBadges({ counts: { ...EMPTY_COUNTS, conditionReports: 2 }, verifiedTreks: 0, verifiedCertTypes: [] })).toEqual([]);
  });
});

describe('WinAnsi text for the PDF', () => {
  it('keeps Latin text, replaces typographic punctuation and strips unsupported accents', () => {
    expect(toWinAnsi('Rūpin “Pass” – 4,650 m…')).toBe('Rupin "Pass" - 4,650 m...');
    expect(toWinAnsi('Café  Zürich\nnext line')).toBe('Café Zürich next line');
    expect(toWinAnsi('₹12,000')).toBe('Rs 12,000');
  });

  it('marks scripts the standard fonts cannot draw', () => {
    expect(toWinAnsi('अनु Sharma')).toBe('??? Sharma');
    expect(isWinAnsi('Anu Sharma')).toBe(true);
    expect(isWinAnsi('अनु')).toBe(false);
    expect(isWinAnsi('Why?')).toBe(true);
  });
});

describe('trek CV PDF', () => {
  const base = {
    handle: 'test_verified',
    displayName: 'Test Verified',
    tier: 'verified_trekker' as const,
    homeCity: 'Pune',
    certifications: [{ type: 'bmc' as const, issuer: 'Nehru Institute of Mountaineering', year: 2019 }],
    badges: ['verified_three' as const],
    profileUrl: 'https://trekkerz.example/u/test_verified',
    generatedAt: NOW,
  };

  it('renders a valid one-page PDF for a short logbook', async () => {
    const entries = [entry({}), entry({ id: 'y', name: 'Hampta Pass', status: 'self' })];
    const bytes = await buildTrekCv({ ...base, entries, stats: logbookStats(entries) });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe('Trek CV: Test Verified');
  });

  it('paginates long logbooks and survives names the fonts cannot draw', async () => {
    const entries = Array.from({ length: 80 }, (_, i) =>
      entry({ id: String(i), name: `Trek ${i} with a very long name that will need to be shortened to fit` }),
    );
    const bytes = await buildTrekCv({ ...base, displayName: 'अनु शर्मा', entries, stats: logbookStats(entries) });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(1);
    expect(doc.getTitle()).toBe('Trek CV: @test_verified');
  });
});

describe('logbook validation', () => {
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return trekLogFromForm(data);
  };
  const schema = trekLogSchema(USER, NOW);

  it('accepts a listed trek and a custom one, and normalises empty fields', () => {
    const listed = schema.parse(form({ trekId: TREK, startDate: '2025-05-01', endDate: '2025-05-04', maxAltitudeM: '' }));
    expect(listed).toMatchObject({ trekId: TREK, customName: null, maxAltitudeM: null, evidencePath: null, evidenceType: null });

    const custom = schema.parse(
      form({ trekId: 'other', customName: 'Pangarchulla Peak', startDate: '2025-05-01', endDate: '2025-05-04', maxAltitudeM: '4590', evidenceType: 'certificate', evidencePath: FILE }),
    );
    expect(custom).toMatchObject({ trekId: null, customName: 'Pangarchulla Peak', maxAltitudeM: 4590, evidencePath: FILE });
  });

  it('rejects missing treks, bad dates, future treks and over-long trips', () => {
    const issues = (values: Record<string, string>) =>
      schema.safeParse(form({ trekId: TREK, startDate: '2025-05-01', endDate: '2025-05-04', ...values })).error?.issues.map((i) => i.path[0]);
    expect(issues({ trekId: '' })).toEqual(['trekId']);
    expect(issues({ trekId: 'other', customName: 'x' })).toEqual(['customName']);
    expect(issues({ endDate: '2025-04-30' })).toEqual(['endDate']);
    expect(issues({ startDate: '2026-06-20', endDate: '2026-06-25' })).toEqual(['startDate']);
    expect(issues({ endDate: '2025-09-01' })).toEqual(['endDate']);
    expect(issues({ maxAltitudeM: '9000' })).toEqual(['maxAltitudeM']);
  });

  it("requires evidence type and file together, inside the user's own folder", () => {
    const issues = (values: Record<string, string>) =>
      schema.safeParse(form({ trekId: TREK, startDate: '2025-05-01', endDate: '2025-05-04', ...values })).error?.issues.map((i) => i.path[0]);
    expect(issues({ evidencePath: FILE })).toEqual(['evidenceType']);
    expect(issues({ evidenceType: 'photo' })).toEqual(['evidencePath']);
    expect(issues({ evidenceType: 'booking', evidencePath: FILE })).toEqual(['evidenceType']);
    const otherUser = FILE.replace(USER, '11111111-1111-4111-8111-111111111111');
    expect(issues({ evidenceType: 'photo', evidencePath: otherUser })).toEqual(['evidencePath']);
    expect(issues({ evidenceType: 'photo', evidencePath: `${USER}/../x.pdf` })).toEqual(['evidencePath']);
    expect(logEvidenceSchema(USER).safeParse({ logId: TREK, evidenceType: 'gpx', evidencePath: FILE }).success).toBe(true);
  });

  it('validates certificates', () => {
    const cert = certificationSchema(USER, NOW);
    expect(cert.parse({ type: 'bmc', issuer: 'NIM Uttarkashi', year: '2019', filePath: FILE })).toEqual({
      type: 'bmc',
      issuer: 'NIM Uttarkashi',
      year: 2019,
      filePath: FILE,
    });
    expect(cert.parse({ type: 'wfr', issuer: 'NOLS', year: '', filePath: FILE }).year).toBeNull();
    const fields = cert.safeParse({ type: 'phd', issuer: 'x', year: '2030', filePath: '' }).error?.issues.map((i) => i.path[0]);
    expect(fields).toEqual(['type', 'issuer', 'year', 'filePath']);
  });
});
