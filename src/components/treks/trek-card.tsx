import { CalendarDays, Mountain } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import type { TrekCard as TrekCardData } from '@/lib/data/treks';
import { difficultyLabel, formatAltitude, formatMonths } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';

export function TrekCard({ trek }: { trek: TrekCardData }) {
  return (
    <Card className="h-full gap-4 py-5">
      <CardHeader className="gap-1 px-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{trek.regionName}</span>
          {trek.isSample ? <Badge variant="warning">{t('sample.badge')}</Badge> : null}
        </div>
        <h3 className="text-lg font-semibold leading-snug">{trek.name}</h3>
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
