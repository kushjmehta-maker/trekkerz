import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { HeartPulse } from 'lucide-react';
import { SampleBanner } from '@/components/common/sample-banner';
import { QuizForm } from '@/components/next-trek/quiz-form';
import { Results } from '@/components/next-trek/results';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { getCurrentUser } from '@/lib/auth/session';
import { getTrekSummaries } from '@/lib/data/treks';
import { difficultyLabel, formatAltitude } from '@/lib/format';
import { t } from '@/lib/i18n';
import { ALTITUDE_BANDS, EMPTY_HISTORY, ruleBasedRanker, type AltitudeBand, type ExperienceLevel, type TrekHistory } from '@/lib/next-trek/score';
import { createClient } from '@/lib/supabase/server';
import { quizFromParams } from '@/lib/validation/next-trek';

export const metadata: Metadata = {
  title: t('nextTrek.title'),
  description: t('nextTrek.metaDescription'),
  alternates: { canonical: '/next-trek' },
};

export default function NextTrekPage({ searchParams }: PageProps<'/next-trek'>) {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">{t('nextTrek.title')}</h1>
        <p className="text-muted-foreground">{t('nextTrek.intro')}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-[28rem] w-full rounded-xl" />}>
        <Finder searchParams={searchParams} />
      </Suspense>
      <Alert>
        <HeartPulse aria-hidden="true" />
        <AlertDescription>{t('nextTrek.safety')}</AlertDescription>
      </Alert>
    </div>
  );
}

/** Logged treks (rejected ones excluded) as the scorer's history. */
async function loadHistory(userId: string): Promise<TrekHistory> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('trek_logs')
    .select('trek_id, max_altitude_m, treks(difficulty, max_altitude_m)')
    .eq('user_id', userId)
    .neq('verification_status', 'rejected');
  const logs = data ?? [];
  const difficulties = logs.map((l) => l.treks?.difficulty).filter((d): d is number => d != null);
  const altitudes = logs.map((l) => l.max_altitude_m ?? l.treks?.max_altitude_m).filter((a): a is number => a != null);
  return {
    maxDifficulty: difficulties.length ? Math.max(...difficulties) : null,
    maxAltitudeM: altitudes.length ? Math.max(...altitudes) : null,
    trekCount: logs.length,
    doneTrekIds: new Set(logs.map((l) => l.trek_id).filter((id): id is string => id !== null)),
  };
}

async function Finder({ searchParams }: { searchParams: PageProps<'/next-trek'>['searchParams'] }) {
  const [params, user, treks] = await Promise.all([searchParams, getCurrentUser(), getTrekSummaries()]);
  const history = user ? await loadHistory(user.id) : EMPTY_HISTORY;
  const { answers, submitted } = quizFromParams(params, user?.profile.fitness_level ?? null);

  // Before the first submit, start from what the logbook already says.
  if (!submitted && history.trekCount > 0) {
    answers.experience = Math.min(5, history.maxDifficulty ?? 0) as ExperienceLevel;
    answers.highestAltitudeM = [...ALTITUDE_BANDS].reverse().find((band) => band <= (history.maxAltitudeM ?? 0)) as AltitudeBand;
  }

  const result = submitted ? ruleBasedRanker({ answers, history, treks }) : null;
  const logbookNote =
    history.trekCount > 0 ? (
      <p className="text-sm text-muted-foreground">
        {t('nextTrek.logbookNote', {
          treks: history.trekCount,
          level: history.maxDifficulty ? difficultyLabel(history.maxDifficulty).toLowerCase() : '–',
          altitude: formatAltitude(history.maxAltitudeM),
        })}
      </p>
    ) : !user ? (
      <p className="text-sm text-muted-foreground">
        <Link href="/login?next=%2Fnext-trek" rel="nofollow" className="font-medium text-primary underline-offset-4 hover:underline">
          {t('nextTrek.signInNote')}
        </Link>
      </p>
    ) : null;

  return (
    <div className="space-y-8">
      {result ? (
        <>
          {result.suggestions.some((s) => s.trek.isSample) ? <SampleBanner /> : null}
          <Results result={result} />
        </>
      ) : null}
      <section aria-label={t('nextTrek.title')} className="space-y-4 rounded-xl border p-4 sm:p-6">
        {logbookNote}
        <QuizForm answers={answers} />
      </section>
    </div>
  );
}
