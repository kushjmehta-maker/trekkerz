import Link from 'next/link';
import { CalendarDays, Mountain } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { difficultyLabel, formatAltitude, formatMonths } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { TrekSummary } from '@/lib/treks/types';

export function TrekCard({ trek, headingLevel = 3 }: { trek: TrekSummary; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <Card className="relative h-full gap-4 py-5 transition-shadow hover:shadow-md has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50">
      <CardHeader className="gap-1 px-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{trek.regionName}</span>
          {trek.isSample ? <Badge variant="warning">{t('sample.badge')}</Badge> : null}
        </div>
        <Heading className="text-lg leading-snug font-semibold">
          {/* The ::after overlay makes the whole card clickable with a single link for screen readers. */}
          <Link href={`/treks/${trek.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
            {trek.name}
          </Link>
        </Heading>
        <p className="line-clamp-2 text-sm text-muted-foreground">{trek.summary}</p>
      </CardHeader>
      <CardContent className="mt-auto space-y-3 px-5">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div>
            <dt className="sr-only">{t('trek.maxAltitude')}</dt>
            <dd className="flex items-center gap-1.5">
              <Mountain className="size-4 text-muted-foreground" aria-hidden="true" />
              {formatAltitude(trek.maxAltitudeM)}
            </dd>
          </div>
          <div>
            <dt className="sr-only">{t('trek.duration')}</dt>
            <dd className="flex items-center gap-1.5">
              <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
              {t('trek.days', { count: trek.durationDays ?? '–' })}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="inline text-muted-foreground">{t('trek.bestMonths')}: </dt>
            <dd className="inline">{formatMonths(trek.bestMonths)}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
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
