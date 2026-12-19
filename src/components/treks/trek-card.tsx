import Link from 'next/link';
import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';
import { difficultyLabel, formatAltitude, formatMonths } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { TrekSummary } from '@/lib/treks/types';
import { ownScale, Ridge, ridgeAltitudes, ridgeShape } from './ridge';

/** Slope labels sit on the downhill side of their camp so the crest line never runs through them. */
function labelShift(i: number, count: number, rising: boolean) {
  if (i === 0 || i === count - 1) return '-50%';
  return rising ? 'calc(-100% - 0.125rem)' : '0.125rem';
}

export function TrekCard({
  trek,
  headingLevel = 3,
  featured = false,
}: {
  trek: TrekSummary;
  headingLevel?: 2 | 3;
  featured?: boolean;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const alts = ridgeAltitudes(trek.ridge, trek.maxAltitudeM);
  // The featured card draws its ridge to its own range; its camp labels carry the real numbers.
  const scale = featured && alts ? ownScale(alts) : undefined;
  const shape = alts ? ridgeShape(alts, 300, 100, undefined, scale) : null;
  const summit = shape?.summit ?? null;
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-card bg-card bg-[linear-gradient(to_bottom,var(--color-surface)_30%,color-mix(in_oklab,var(--color-mist)_45%,var(--color-surface)))] shadow-card ring-1 ring-ink/[0.04] transition-[box-shadow,translate] duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lift',
        'has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-focus',
      )}
    >
      <div className={cn('flex flex-col gap-2 px-6 pt-6', featured && 'md:px-9 md:pt-9')}>
        <div className="flex flex-wrap items-center gap-2 text-xs text-quiet">
          <span>{trek.regionName}</span>
          {trek.isSample ? <Badge variant="warning">{t('sample.badge')}</Badge> : null}
        </div>
        <Heading className={cn('font-display leading-[1.1]', featured ? 'text-3xl md:text-[2.75rem]' : 'text-2xl')}>
          {/* The ::after overlay makes the whole card clickable with a single link for screen readers. */}
          <Link href={`/treks/${trek.slug}`} className="outline-none after:absolute after:inset-0 group-hover:underline group-hover:decoration-1 group-hover:underline-offset-[0.18em]">
            {trek.name}
          </Link>
        </Heading>
        <p className={cn('text-ink-2', featured ? 'line-clamp-3 max-w-[48ch] text-lg' : 'line-clamp-2 text-sm')}>{trek.summary}</p>
      </div>

      <div className={cn('relative mt-auto pt-8', featured && 'md:flex md:flex-1 md:flex-col md:justify-end md:pt-12')}>
        {alts && summit ? (
          <div className={cn('relative', featured ? 'h-44 md:h-auto md:min-h-56 md:flex-1' : 'h-24')}>
            <Ridge alts={alts} id={`ridge-${trek.slug}`} scale={scale} className="h-full" />
            {/* Camps along the crest; the summit gets the label. */}
            {shape?.points.map((p, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="absolute size-1.5 -translate-1/2 rounded-full bg-brand ring-2 ring-surface"
                style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
              />
            ))}
            {/* The featured trek also labels each camp, so its larger ridge reads as the climb day by day. */}
            {featured && shape
              ? shape.points.map((p, i) =>
                  p === summit ? null : (
                    <span
                      key={`alt-${i}`}
                      aria-hidden="true"
                      className="absolute text-[0.6875rem] whitespace-nowrap text-quiet tabular-nums"
                      style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, translate: `${labelShift(i, shape.points.length, p.x < summit.x)} calc(-100% - 0.375rem)` }}
                    >
                      {formatAltitude(alts![i])}
                    </span>
                  ),
                )
              : null}
            <dl
              className="pointer-events-none absolute flex flex-col items-center"
              style={{ left: `${Math.min(Math.max(summit.x, 0.14), 0.86) * 100}%`, top: `${summit.y * 100}%`, translate: '-50% calc(-100% - 0.5rem)' }}
            >
              <dt className="sr-only">{t('trek.maxAltitude')}</dt>
              <dd className="rounded-pill bg-surface/90 px-2.5 py-0.5 text-xs font-medium tabular-nums shadow-card backdrop-blur-sm">
                {formatAltitude(trek.maxAltitudeM)}
              </dd>
            </dl>
          </div>
        ) : null}
        <dl className={cn('grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 bg-paper-2 px-6 pb-5 text-sm', featured && 'md:px-9 md:pb-7', alts ? 'pt-2' : 'pt-4')}>
          {alts ? null : (
            <div className="col-span-2">
              <dt className="sr-only">{t('trek.maxAltitude')}</dt>
              <dd className="font-medium tabular-nums">{formatAltitude(trek.maxAltitudeM)}</dd>
            </div>
          )}
          <div>
            <dt className="sr-only">{t('trek.duration')}</dt>
            <dd className="font-medium whitespace-nowrap tabular-nums">{t('trek.days', { count: trek.durationDays ?? '-' })}</dd>
          </div>
          <div className="text-right">
            <dt className="sr-only">{t('trek.price')}</dt>
            <dd className="font-medium whitespace-nowrap">
              {trek.fromPrice
                ? t('home.fromPrice', { price: formatMoney(trek.fromPrice.amountMinor, trek.fromPrice.currency) })
                : t('home.noBatches')}
            </dd>
          </div>
          <div className="col-span-2 text-ink-2">
            <dt className="inline text-quiet">{t('trek.bestMonths')}: </dt>
            <dd className="inline">{formatMonths(trek.bestMonths)}</dd>
          </div>
          <div className="col-span-2 pt-1">
            <dt className="sr-only">{t('trek.difficultyLabel')}</dt>
            <dd>
              <Badge variant="outline" className="bg-surface">{difficultyLabel(trek.difficulty)}</Badge>
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
