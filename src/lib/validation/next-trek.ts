import { ALTITUDE_BANDS, type AltitudeBand, type ExperienceLevel, type QuizAnswers } from '@/lib/next-trek/score';
import { PREFERENCES, type Preference } from '@/lib/next-trek/tags';

export const DAY_OPTIONS = [3, 5, 7, 10] as const;
/** Budget choices in whole rupees. */
export const BUDGET_OPTIONS = [8000, 10000, 12500, 15000, 20000] as const;

type Params = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const int = (value: string | string[] | undefined) => {
  const n = Number.parseInt(one(value) ?? '', 10);
  return Number.isFinite(n) ? n : null;
};

/**
 * Quiz answers from the URL. Lenient: anything missing or invalid falls back to a safe default,
 * so shared or edited links never error. `fitnessFallback` is the profile's fitness level.
 */
export function quizFromParams(params: Params, fitnessFallback: number | null): { answers: QuizAnswers; submitted: boolean } {
  const experience = int(params.experience);
  const altitude = int(params.altitude);
  const fitness = int(params.fitness) ?? fitnessFallback;
  const month = int(params.month);
  const days = int(params.days);
  const budget = int(params.budget);
  const prefs = (Array.isArray(params.pref) ? params.pref : params.pref ? [params.pref] : []).filter((p): p is Preference =>
    (PREFERENCES as readonly string[]).includes(p),
  );

  return {
    submitted: one(params.go) === '1',
    answers: {
      experience: (experience !== null && experience >= 0 && experience <= 5 ? experience : 0) as ExperienceLevel,
      highestAltitudeM: (ALTITUDE_BANDS as readonly number[]).includes(altitude ?? -1) ? (altitude as AltitudeBand) : 0,
      fitness: (fitness !== null && fitness >= 1 && fitness <= 5 ? fitness : 3) as QuizAnswers['fitness'],
      month: month !== null && month >= 1 && month <= 12 ? month : null,
      maxDays: days !== null && (DAY_OPTIONS as readonly number[]).includes(days) ? days : null,
      budgetMinor: budget !== null && (BUDGET_OPTIONS as readonly number[]).includes(budget) ? budget * 100 : null,
      preferences: [...new Set(prefs)],
    },
  };
}
