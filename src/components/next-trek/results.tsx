import Link from 'next/link';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { difficultyLabel, formatAltitude } from '@/lib/format';
import { t } from '@/lib/i18n';
import { reasonText } from '@/lib/next-trek/reasons';
import type { NextTrekResult } from '@/lib/next-trek/score';

export function Results({ result }: { result: NextTrekResult }) {
  const { suggestions, limits } = result;
  return (
    <section aria-labelledby="results-title" className="space-y-5">
      <h2 id="results-title" className="text-3xl leading-tight">
        {t('nextTrek.resultsTitle')}
      </h2>
      {suggestions.length === 0 ? (
        <p className="text-muted-foreground">{t('nextTrek.noneEligible')}</p>
      ) : (
        <>
          {result.eligibleCount < 3 ? <p className="text-sm">{t('nextTrek.fewer', { count: result.eligibleCount })}</p> : null}
          {result.relaxed ? <p className="text-sm text-muted-foreground">{t('nextTrek.relaxedNote')}</p> : null}
          <ol className="space-y-4">
            {suggestions.map(({ trek, reasons, cautions }, index) => (
              <li key={trek.id} className="space-y-3 rounded-card border bg-card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">#{index + 1}</p>
                    <h3 className="text-2xl leading-tight">
                      <Link href={`/treks/${trek.slug}`} className="decoration-1 underline-offset-[0.18em] hover:text-brand hover:underline">
                        {trek.name}
                      </Link>
                    </h3>
                    <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                      <span>{trek.regionName}</span>
                      <span>{t('trek.days', { count: trek.durationDays ?? '-' })}</span>
                      <span className="tabular-nums">{formatAltitude(trek.maxAltitudeM)}</span>
                    </p>
                  </div>
                  <Badge variant="outline">{difficultyLabel(trek.difficulty)}</Badge>
                </div>
                <ul className="space-y-1.5 text-sm">
                  {reasons.map((reason) => (
                    <li key={reason.key} className="flex gap-2">
                      <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{reasonText(reason)}</span>
                    </li>
                  ))}
                  {cautions.map((caution) => (
                    <li key={caution.key} className="flex gap-2">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                      <span>{reasonText(caution)}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link href={`/treks/${trek.slug}`}>{t('nextTrek.seeTrek')}</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/treks/${trek.slug}/operators`}>{t('nextTrek.seeOperators')}</Link>
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <details className="rounded-lg border p-4 text-sm">
        <summary className="cursor-pointer font-medium">{t('nextTrek.howTitle')}</summary>
        <div className="mt-3 space-y-1.5">
          <p className="font-medium">
            {t('nextTrek.howLimits', {
              difficulty: difficultyLabel(limits.maxDifficulty).toLowerCase(),
              altitude: formatAltitude(limits.maxAltitudeM),
            })}
          </p>
          {limits.basis.map((reason) => (
            <p key={reason.key}>{reasonText(reason)}</p>
          ))}
        </div>
      </details>
    </section>
  );
}
