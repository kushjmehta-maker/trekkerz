import type { MessageKey } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { TrekSummary } from '@/lib/treks/types';
import { trekTags, type Preference } from './tags';

/**
 * Rule-based Next Trek scorer. Pure: no I/O, no clock, no randomness, so it is fully testable and
 * can be swapped for another ranker (for example an AI model) behind the `NextTrekRanker` type.
 *
 * Safety limits are hard and never relaxed:
 *   - difficulty at most one level above the hardest trek done (no step up when fitness is 1-2);
 *   - highest point at most 1,000 m above the highest point reached, and never above 4,000 m
 *     for someone who has not been above 3,000 m.
 * Fit (season, budget, days, preferences, not repeating a trek) is soft: when too few treks fit
 * everything, the closest matches are returned with the mismatch stated plainly.
 */

/** Hardest trek done: 0 = never trekked, otherwise the 1-5 difficulty scale. */
export type ExperienceLevel = 0 | 1 | 2 | 3 | 4 | 5;

/** Highest altitude reached, as the lower bound of the band chosen in the quiz (metres). */
export const ALTITUDE_BANDS = [0, 2500, 3500, 4500] as const;
export type AltitudeBand = (typeof ALTITUDE_BANDS)[number];

export interface QuizAnswers {
  experience: ExperienceLevel;
  highestAltitudeM: AltitudeBand;
  /** Self-assessed 1 (rarely active) to 5 (endurance athlete). */
  fitness: 1 | 2 | 3 | 4 | 5;
  /** Month you want to go, 1-12, or null for any. */
  month: number | null;
  /** Most days you can spend, or null for any. */
  maxDays: number | null;
  /** Most you want to pay per person, in minor units, or null for any. */
  budgetMinor: number | null;
  preferences: Preference[];
}

/** What the logbook says. Rejected logs must be excluded by the caller. */
export interface TrekHistory {
  /** Hardest difficulty among logged treks that are on Trekkerz. */
  maxDifficulty: number | null;
  /** Highest altitude reached across all logged treks. */
  maxAltitudeM: number | null;
  trekCount: number;
  doneTrekIds: ReadonlySet<string>;
}

export const EMPTY_HISTORY: TrekHistory = { maxDifficulty: null, maxAltitudeM: null, trekCount: 0, doneTrekIds: new Set() };

export interface Reason {
  key: MessageKey;
  vars?: Record<string, string | number>;
}

export interface Suggestion {
  trek: TrekSummary;
  score: number;
  /** Why this trek fits, most important first. */
  reasons: Reason[];
  /** Where it does not fit what was asked, or things to prepare for. */
  cautions: Reason[];
}

export interface Limits {
  baseDifficulty: number;
  maxDifficulty: number;
  referenceAltitudeM: number;
  maxAltitudeM: number;
  /** Where the limits came from, for the "how we chose" note. */
  basis: Reason[];
}

export interface NextTrekResult {
  suggestions: Suggestion[];
  limits: Limits;
  /** True when at least one suggestion misses something the trekker asked for. */
  relaxed: boolean;
  /** Treks within the safety limits, before fit is considered. */
  eligibleCount: number;
}

export interface RankerInput {
  answers: QuizAnswers;
  history: TrekHistory;
  treks: readonly TrekSummary[];
  count?: number;
}

export type NextTrekRanker = (input: RankerInput) => NextTrekResult;

export const ALTITUDE_STEP_M = 1000;
export const FIRST_TIMER_CEILING_M = 4000;
const FIRST_TIMER_REFERENCE_M = 3000;

/** The difficulty and altitude ceilings for this trekker. */
export function computeLimits(answers: QuizAnswers, history: TrekHistory): Limits {
  const basis: Reason[] = [];
  const logged = history.maxDifficulty ?? 0;
  const claimed = answers.experience;
  // Someone who has never trekked is treated as ready for easy treks; the step up then depends on fitness.
  const baseDifficulty = Math.max(1, logged, claimed);
  if (logged >= claimed && logged > 0) basis.push({ key: 'nextTrek.basis.loggedDifficulty', vars: { level: logged } });
  else if (claimed > 0) basis.push({ key: 'nextTrek.basis.claimedDifficulty', vars: { level: claimed } });
  else basis.push({ key: 'nextTrek.basis.firstTrek' });

  const stepUp = answers.fitness >= 3;
  const maxDifficulty = Math.min(5, stepUp ? baseDifficulty + 1 : baseDifficulty);
  basis.push({ key: stepUp ? 'nextTrek.basis.stepUp' : 'nextTrek.basis.noStepUp', vars: { level: maxDifficulty } });

  const referenceAltitudeM = Math.max(history.maxAltitudeM ?? 0, answers.highestAltitudeM);
  const maxAltitudeM =
    referenceAltitudeM < FIRST_TIMER_REFERENCE_M ? FIRST_TIMER_CEILING_M : referenceAltitudeM + ALTITUDE_STEP_M;
  basis.push(
    referenceAltitudeM < FIRST_TIMER_REFERENCE_M
      ? { key: 'nextTrek.basis.altitudeFirst', vars: { max: maxAltitudeM } }
      : {
          key: (history.maxAltitudeM ?? 0) >= answers.highestAltitudeM ? 'nextTrek.basis.altitudeLogged' : 'nextTrek.basis.altitudeClaimed',
          vars: { reached: referenceAltitudeM, max: maxAltitudeM },
        },
  );

  return { baseDifficulty, maxDifficulty, referenceAltitudeM, maxAltitudeM, basis };
}

const monthDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 12 - Math.abs(a - b));

type Miss = 'season' | 'budget' | 'days' | 'done';

function evaluate(trek: TrekSummary, answers: QuizAnswers, history: TrekHistory, limits: Limits) {
  const reasons: Reason[] = [];
  const cautions: Reason[] = [];
  const misses: Miss[] = [];
  let score = 0;

  // Difficulty: a one-level step up is the best progression; matching is good; easier is fine.
  if (trek.difficulty > limits.baseDifficulty) {
    score += 3;
    reasons.push({ key: 'nextTrek.reasons.stepUp', vars: { level: trek.difficulty } });
  } else if (trek.difficulty === limits.baseDifficulty) {
    score += 2.5;
    reasons.push({ key: 'nextTrek.reasons.sameLevel', vars: { level: trek.difficulty } });
  } else {
    score += 1.5 - 0.5 * (limits.baseDifficulty - trek.difficulty);
    reasons.push({ key: 'nextTrek.reasons.easier', vars: { level: trek.difficulty } });
  }

  if (trek.maxAltitudeM !== null) {
    const gain = trek.maxAltitudeM - limits.referenceAltitudeM;
    if (limits.referenceAltitudeM >= FIRST_TIMER_REFERENCE_M && gain > 500) {
      cautions.push({ key: 'nextTrek.cautions.altitudeGain', vars: { gain: Math.round(gain / 50) * 50 } });
    } else if (limits.referenceAltitudeM < FIRST_TIMER_REFERENCE_M && trek.maxAltitudeM >= 3500) {
      cautions.push({ key: 'nextTrek.cautions.firstHigh', vars: { altitude: trek.maxAltitudeM } });
    }
  }

  if (answers.month !== null) {
    const distance = trek.bestMonths.length ? Math.min(...trek.bestMonths.map((m) => monthDistance(m, answers.month!))) : 12;
    if (distance === 0) {
      score += 3;
      reasons.push({ key: 'nextTrek.reasons.season', vars: { month: answers.month } });
    } else if (distance === 1) {
      score += 1;
      cautions.push({ key: 'nextTrek.cautions.shoulder', vars: { month: answers.month } });
    } else {
      misses.push('season');
      cautions.push({ key: 'nextTrek.cautions.offSeason', vars: { month: answers.month } });
    }
  }

  if (answers.budgetMinor !== null) {
    if (!trek.fromPrice) {
      cautions.push({ key: 'nextTrek.cautions.noPrice' });
    } else if (trek.fromPrice.amountMinor <= answers.budgetMinor) {
      score += 2;
      reasons.push({ key: 'nextTrek.reasons.budget', vars: { price: formatMoney(trek.fromPrice.amountMinor, trek.fromPrice.currency) } });
    } else {
      misses.push('budget');
      cautions.push({ key: 'nextTrek.cautions.overBudget', vars: { price: formatMoney(trek.fromPrice.amountMinor, trek.fromPrice.currency) } });
    }
  }

  if (answers.maxDays !== null && trek.durationDays !== null) {
    if (trek.durationDays <= answers.maxDays) {
      score += 1;
      reasons.push({ key: 'nextTrek.reasons.days', vars: { days: trek.durationDays } });
    } else {
      misses.push('days');
      cautions.push({ key: 'nextTrek.cautions.tooLong', vars: { days: trek.durationDays } });
    }
  }

  if (answers.preferences.length) {
    const tags = trekTags(trek);
    const matched = answers.preferences.filter((p) => tags.has(p));
    if (matched.length) {
      score += Math.min(4, 2 * matched.length);
      reasons.push({ key: 'nextTrek.reasons.preferences', vars: { list: matched.join(',') } });
    }
  }

  if (trek.upcomingBatches > 0) {
    score += 0.5;
    reasons.push(
      trek.upcomingBatches === 1
        ? { key: 'nextTrek.reasons.departuresOne' }
        : { key: 'nextTrek.reasons.departures', vars: { count: trek.upcomingBatches } },
    );
  }

  if (history.doneTrekIds.has(trek.id)) {
    misses.push('done');
    cautions.push({ key: 'nextTrek.cautions.done' });
  }

  return { score, reasons, cautions, misses };
}

/** Within the safety limits, fewest mismatches first, then highest score, then name. */
export function scoreNextTreks({ answers, history, treks, count = 3 }: RankerInput): NextTrekResult {
  const limits = computeLimits(answers, history);
  const eligible = treks.filter(
    (trek) => trek.difficulty <= limits.maxDifficulty && (trek.maxAltitudeM === null || trek.maxAltitudeM <= limits.maxAltitudeM),
  );

  const ranked = eligible
    .map((trek) => ({ trek, ...evaluate(trek, answers, history, limits) }))
    .sort(
      (a, b) =>
        a.misses.length - b.misses.length ||
        Number(a.misses.includes('done')) - Number(b.misses.includes('done')) ||
        b.score - a.score ||
        a.trek.name.localeCompare(b.trek.name),
    )
    .slice(0, count);

  return {
    suggestions: ranked.map(({ trek, score, reasons, cautions }) => ({ trek, score, reasons, cautions })),
    limits,
    relaxed: ranked.some((r) => r.misses.length > 0),
    eligibleCount: eligible.length,
  };
}

export const ruleBasedRanker: NextTrekRanker = scoreNextTreks;
