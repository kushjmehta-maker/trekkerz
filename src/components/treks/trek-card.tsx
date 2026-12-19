import Link from 'next/link';
import { CalendarDays, Mountain } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { difficultyLabel, formatAltitude, formatMonths } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { TrekSummary } from '@/lib/treks/types';

/** Shared top of the altitude rule, so every card's summit sits on the same scale. */
const ALTITUDE_SCALE_M = 6000;

export function TrekCard({ trek, headingLevel = 3 }: { trek: TrekSummary; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const reach = trek.maxAltitudeM ? Math.min(trek.maxAltitudeM / ALTITUDE_SCALE_M, 1) : 0;
  return (
    <Card className="group relative h-full gap-5 py-6 transition-[border-color,box-shadow] duration-200 hover:border-ink/30 hover:shadow-card has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-focus">
      <CardHeader className="gap-2 px-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-quiet">
          <span>{trek.regionName}</span>
          {trek.isSample ? <Badge variant="warning">{t('sample.badge')}</Badge> : null}
        </div>
        <Heading className="font-display text-2xl leading-tight font-semibold">
          {/* The ::after overlay makes the whole card clickable with a single link for screen readers. */}
          <Link href={`/treks/${trek.slug}`} className="outline-none after:absolute after:inset-0 group-hover:underline group-hover:decoration-1 group-hover:underline-offset-[0.18em]">
            {trek.name}
          </Link>
        </Heading>
        <p className="line-clamp-2 text-sm text-ink-2">{trek.summary}</p>
      </CardHeader>
      <CardContent className="mt-auto space-y-4 px-6">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <div>
            <dt className="sr-only">{t('trek.maxAltitude')}</dt>
            <dd className="flex items-center gap-1.5 font-medium tabular-nums">
              <Mountain className="size-4 text-brand" aria-hidden="true" />
              {formatAltitude(trek.maxAltitudeM)}
            </dd>
          </div>
          <div className="justify-self-end">
            <dt className="sr-only">{t('trek.duration')}</dt>
            <dd className="flex items-center gap-1.5 tabular-nums">
              <CalendarDays className="size-4 text-quiet" aria-hidden="true" />
              {t('trek.days', { count: trek.durationDays ?? '-' })}
            </dd>
          </div>
          <div aria-hidden="true" className="col-span-2 h-1.5 overflow-hidden rounded-pill bg-paper-3">
            <div className="h-full rounded-pill bg-brand" style={{ width: `${reach * 100}%` }} />
          </div>
          <div className="col-span-2">
            <dt className="inline text-quiet">{t('trek.bestMonths')}: </dt>
            <dd className="inline">{formatMonths(trek.bestMonths)}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-4 text-sm">
          <Badge variant="outline">{difficultyLabel(trek.difficulty)}</Badge>
          <span className="font-medium">
            {trek.fromPrice
              ? t('home.fromPrice', { price: formatMoney(trek.fromPrice.amountMinor, trek.fromPrice.currency) })
              : t('home.noBatches')}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

