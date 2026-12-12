import { describe, expect, it } from 'vitest';
import { buildRevisionDiff, isEmptyDiff, type EditableTrekColumns, type RevisionDay } from '@/lib/treks/revisions';
import { revisionSchema } from '@/lib/validation/trek-content';

const current: EditableTrekColumns = {
  summary: 'A classic winter summit trek above Sankri.',
  difficulty: 2,
  max_altitude_m: 3810,
  distance_km: 20,
  best_months: [12, 1, 2],
  start_point_name: 'Sankri',
  permits_text: 'Forest permit at Sankri.',
  access_text: null,
  medical_help_text: 'PHC Mori',
  network_text: null,
  safety_notes: null,
};
const day = (n: number, title: string): RevisionDay => ({
  day_number: n, title, distance_km: 4, start_alt_m: 1920, end_alt_m: 2800, description: null,
});

describe('buildRevisionDiff', () => {
  it('keeps only changed fields and treats month order and numeric types as equal', () => {
    const diff = buildRevisionDiff(current, [day(1, 'Sankri')], { ...current, best_months: [1, 2, 12], max_altitude_m: 3800 }, [day(1, 'Sankri')]);
    expect(diff).toEqual({ fields: { max_altitude_m: 3800 } });
  });

  it('includes the full itinerary when any day changes', () => {
    const diff = buildRevisionDiff(current, [day(1, 'Sankri')], current, [day(1, 'Sankri'), day(2, 'Juda ka Talab')]);
    expect(diff.days).toHaveLength(2);
    expect(diff.fields).toEqual({});
  });

  it('detects an empty edit', () => {
    expect(isEmptyDiff(buildRevisionDiff(current, [day(1, 'A')], current, [day(1, 'A')]))).toBe(true);
  });
});

describe('revisionSchema', () => {
  const base = {
    trekId: '3f0c2a4e-8b1d-4c6a-9e2f-1a2b3c4d5e6f',
    note: 'Walked it in October 2026.',
    summary: 'A classic winter summit trek above Sankri.',
    difficulty: '2',
    maxAltitudeM: '3810',
    distanceKm: '',
    bestMonths: ['1', '12', '12'],
    startPointName: '',
    permitsText: '',
    accessText: '',
    medicalHelpText: '',
    networkText: '',
    safetyNotes: '',
    gpxPath: '',
    days: JSON.stringify([{ title: 'Sankri to Juda ka Talab', distanceKm: 4, startAltM: 1920, endAltM: 2800, description: '' }]),
  };

  it('normalises form input', () => {
    const parsed = revisionSchema.parse(base);
    expect(parsed).toMatchObject({ difficulty: 2, maxAltitudeM: 3810, distanceKm: null, bestMonths: [1, 12], permitsText: null });
    expect(parsed.days[0]).toEqual({ title: 'Sankri to Juda ka Talab', distanceKm: 4, startAltM: 1920, endAltM: 2800, description: null });
  });

  it.each([
    ['a short summary', { summary: 'Too short' }],
    ['no months', { bestMonths: [] }],
    ['an impossible altitude', { maxAltitudeM: '9000' }],
    ['broken itinerary JSON', { days: '[{' }],
    ['an empty itinerary', { days: '[]' }],
    ['a missing note', { note: '' }],
  ])('rejects %s', (_, overrides) => {
    expect(revisionSchema.safeParse({ ...base, ...overrides }).success).toBe(false);
  });
});
