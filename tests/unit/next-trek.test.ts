import { describe, expect, it } from 'vitest';
import { reasonText } from '@/lib/next-trek/reasons';
import { computeLimits, EMPTY_HISTORY, scoreNextTreks, type QuizAnswers, type TrekHistory } from '@/lib/next-trek/score';
import { trekTags } from '@/lib/next-trek/tags';
import type { TrekSummary } from '@/lib/treks/types';
import { quizFromParams } from '@/lib/validation/next-trek';

const trek = (slug: string, difficulty: number, maxAltitudeM: number, over: Partial<TrekSummary> = {}): TrekSummary => ({
  id: slug,
  slug,
  name: slug,
  summary: '',
  difficulty,
  maxAltitudeM,
  durationDays: 5,
  distanceKm: 30,
  bestMonths: [5, 6, 9, 10],
  isSample: false,
  regionName: 'Himachal Pradesh',
  regionSlug: 'himachal-pradesh',
  updatedAt: '2026-01-01',
  fromPrice: { amountMinor: 1_000_000, currency: 'INR' },
  upcomingBatches: 1,
  ...over,
});

const CATALOGUE = [
  trek('kareri', 1, 2934, { summary: 'A forested walk to a snow-fed lake.' }),
  trek('dayara', 1, 3640, { summary: 'Wide alpine meadows.', bestMonths: [12, 1, 2, 3] }),
  trek('beas-kund', 2, 3700),
  trek('kedarkantha', 2, 3810, { summary: 'A classic winter summit trek.', bestMonths: [12, 1, 2, 3, 4], fromPrice: { amountMinor: 1_250_000, currency: 'INR' } }),
  trek('bhrigu', 2, 4235),
  trek('hampta', 3, 4270, { summary: 'A crossover pass.', durationDays: 5 }),
  trek('rupin', 4, 4650, { durationDays: 8 }),
  trek('pin-parvati', 5, 5319, { durationDays: 11 }),
];

const answers = (over: Partial<QuizAnswers> = {}): QuizAnswers => ({
  experience: 0,
  highestAltitudeM: 0,
  fitness: 3,
  month: null,
  maxDays: null,
  budgetMinor: null,
  preferences: [],
  ...over,
});

const history = (over: Partial<TrekHistory>): TrekHistory => ({ ...EMPTY_HISTORY, ...over });
const slugs = (result: ReturnType<typeof scoreNextTreks>) => result.suggestions.map((s) => s.trek.slug);

describe('safety limits', () => {
  it('lets a fit first-timer step up one level, below 4,000 m', () => {
    expect(computeLimits(answers(), EMPTY_HISTORY)).toMatchObject({ baseDifficulty: 1, maxDifficulty: 2, maxAltitudeM: 4000 });
  });

  it('does not step up when fitness is low', () => {
    expect(computeLimits(answers({ fitness: 2, experience: 3 }), EMPTY_HISTORY).maxDifficulty).toBe(3);
  });

  it('allows at most 1,000 m above the highest point reached, from the logbook or the quiz', () => {
    expect(computeLimits(answers(), history({ maxDifficulty: 3, maxAltitudeM: 4270 }))).toMatchObject({
      maxDifficulty: 4,
      maxAltitudeM: 5270,
    });
    expect(computeLimits(answers({ highestAltitudeM: 3500 }), EMPTY_HISTORY).maxAltitudeM).toBe(4500);
  });

  it('never caps difficulty above 5', () => {
    expect(computeLimits(answers({ experience: 5, fitness: 5 }), EMPTY_HISTORY).maxDifficulty).toBe(5);
  });
});

describe('scoreNextTreks', () => {
  it('never suggests a trek beyond the limits, even when nothing else fits', () => {
    const result = scoreNextTreks({ answers: answers({ month: 7, maxDays: 3, budgetMinor: 100 }), history: EMPTY_HISTORY, treks: CATALOGUE });
    expect(result.suggestions).toHaveLength(3);
    for (const { trek: t } of result.suggestions) {
      expect(t.difficulty).toBeLessThanOrEqual(2);
      expect(t.maxAltitudeM!).toBeLessThanOrEqual(4000);
    }
    expect(result.relaxed).toBe(true);
  });

  it('returns fewer than 3 rather than break the limits', () => {
    const result = scoreNextTreks({ answers: answers({ fitness: 1 }), history: EMPTY_HISTORY, treks: CATALOGUE });
    expect(slugs(result).sort()).toEqual(['dayara', 'kareri']);
    expect(result.eligibleCount).toBe(2);
  });

  it('prefers a one-level step up that is in season and within budget', () => {
    const result = scoreNextTreks({
      answers: answers({ month: 12, budgetMinor: 1_300_000 }),
      history: history({ maxDifficulty: 1, maxAltitudeM: 3640, trekCount: 1, doneTrekIds: new Set(['dayara']) }),
      treks: CATALOGUE,
    });
    expect(slugs(result)[0]).toBe('kedarkantha');
    const top = result.suggestions[0];
    expect(top.reasons.map((r) => r.key)).toEqual(
      expect.arrayContaining(['nextTrek.reasons.stepUp', 'nextTrek.reasons.season', 'nextTrek.reasons.budget']),
    );
    expect(slugs(result)).not.toContain('dayara');
  });

  it('only suggests a trek already done when nothing new fits, and says so', () => {
    const done = new Set(['kareri', 'dayara']);
    const result = scoreNextTreks({ answers: answers({ fitness: 1 }), history: history({ maxDifficulty: 1, maxAltitudeM: 3640, trekCount: 2, doneTrekIds: done }), treks: CATALOGUE.slice(0, 2) });
    expect(result.suggestions.every((s) => s.cautions.some((c) => c.key === 'nextTrek.cautions.done'))).toBe(true);
  });

  it('boosts treks matching preferences and is deterministic', () => {
    const input = { answers: answers({ preferences: ['lakes' as const] }), history: EMPTY_HISTORY, treks: CATALOGUE };
    // Both lake treks (a "kund" is a lake) outrank a higher-scoring step up without one.
    expect(slugs(scoreNextTreks(input)).slice(0, 2).sort()).toEqual(['beas-kund', 'kareri']);
    expect(scoreNextTreks(input)).toEqual(scoreNextTreks(input));
  });

  it('warns about large altitude gains', () => {
    const result = scoreNextTreks({ answers: answers(), history: history({ maxDifficulty: 2, maxAltitudeM: 3600, trekCount: 1 }), treks: [trek('hampta', 3, 4270)] });
    expect(result.suggestions[0].cautions).toContainEqual({ key: 'nextTrek.cautions.altitudeGain', vars: { gain: 650 } });
  });
});

describe('quiz helpers', () => {
  it('infers preference tags from names and summaries', () => {
    expect([...trekTags({ name: 'Brahmatal', summary: 'Frozen lakes and snow-laden forest.' })].sort()).toEqual(['forests', 'lakes', 'snow']);
    expect([...trekTags({ name: 'Hampta Pass', summary: 'A crossover.' })]).toEqual(['passes']);
  });

  it('parses the URL leniently with safe defaults', () => {
    const { answers: a, submitted } = quizFromParams(
      { go: '1', experience: '9', altitude: '3500', fitness: 'x', month: '13', days: '7', budget: '12500', pref: ['lakes', 'bogus', 'lakes'] },
      4,
    );
    expect(submitted).toBe(true);
    expect(a).toEqual({ experience: 0, highestAltitudeM: 3500, fitness: 4, month: null, maxDays: 7, budgetMinor: 1_250_000, preferences: ['lakes'] });
    expect(quizFromParams({}, null).answers.fitness).toBe(3);
  });

  it('renders reasons in plain language', () => {
    expect(reasonText({ key: 'nextTrek.reasons.season', vars: { month: 12 } })).toBe('In season in December.');
    expect(reasonText({ key: 'nextTrek.reasons.stepUp', vars: { level: 2 } })).toBe('A manageable step up: easy to moderate.');
    expect(reasonText({ key: 'nextTrek.reasons.preferences', vars: { list: 'lakes,passes' } })).toBe('Has what you asked for: lakes, pass crossings.');
    expect(reasonText({ key: 'nextTrek.cautions.altitudeGain', vars: { gain: 650 } })).toBe('About 650 m higher than you have been. Plan acclimatisation days.');
  });
});
