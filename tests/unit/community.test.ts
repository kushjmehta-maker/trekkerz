import { describe, expect, it } from 'vitest';
import { answerSchema, conditionReportSchema, questionSchema } from '@/lib/validation/community';

const trekId = '3f0c2a4e-8b1d-4c6a-9e2f-1a2b3c4d5e6f';
const now = new Date('2026-12-12T08:00:00Z');
const report = { trekId, observedOn: '2026-12-10', snow: '', weather: '', trailStatus: 'Open', note: '' };

describe('community schemas', () => {
  it('trims questions and enforces length limits', () => {
    expect(questionSchema.parse({ trekId, body: '  Is it icy in January?  ' }).body).toBe('Is it icy in January?');
    expect(questionSchema.safeParse({ trekId, body: 'Short?' }).success).toBe(false);
    expect(answerSchema.safeParse({ questionId: 'not-a-uuid', body: 'Yes' }).success).toBe(false);
  });

  it('accepts recent condition reports and stores empty fields as null', () => {
    expect(conditionReportSchema(now).parse(report)).toEqual({ ...report, snow: null, weather: null, note: null });
  });

  it.each([
    ['future dates', { observedOn: '2026-12-20' }],
    ['dates older than 90 days', { observedOn: '2026-08-01' }],
    ['malformed dates', { observedOn: '10/12/2026' }],
    ['empty reports', { trailStatus: '' }],
  ])('rejects %s', (_, overrides) => {
    expect(conditionReportSchema(now).safeParse({ ...report, ...overrides }).success).toBe(false);
  });
});
