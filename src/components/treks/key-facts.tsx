import { cn } from 'cn';
import { difficultyLabel, formatAltitude, formatKm, formatMonths } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { TrekDetail } from '@/lib/treks/types';

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function MonthStrip({ months }: { months: readonly number[] }) {
  return (
    <div>
      <span className="sr-only">{formatMonths(months)}</span>
      <ol className="grid grid-cols-12 gap-0.5" aria-hidden="true">
        {MONTHS.map((m) => (
          <li
            key={m}
            title={t(`months.${m}` as MessageKey)}
            className={cn(
              'rounded-sm py-1 text-center text-[11px] font-medium',
              months.includes(m) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
            )}
          >
            {t(`months.${m}` as MessageKey).charAt(0)}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function KeyFacts({ trek }: { trek: TrekDetail }) {
  const facts: Array<[string, string]> = [
    [t('trek.maxAltitude'), formatAltitude(trek.maxAltitudeM)],
    [t('trek.duration'), trek.durationDays ? t('trek.days', { count: trek.durationDays }) : '–'],
    [t('trek.distance'), trek.distanceKm ? t('trek.distanceValue', { km: formatKm(trek.distanceKm) }) : '–'],
    [t('trek.difficultyLabel'), t('trek.difficultyValue', { level: trek.difficulty, label: difficultyLabel(trek.difficulty) })],
    [t('trek.startPoint'), trek.startPointName ?? '–'],
    [
      t('trek.price'),
      trek.fromPrice
        ? `${t('trek.priceFrom', { price: formatMoney(trek.fromPrice.amountMinor, trek.fromPrice.currency) })} · ${t('trek.batchesCount', { count: trek.upcomingBatches })}`
        : t('trek.noBatches'),
    ],
  ];

  return (
    <section aria-labelledby="facts-title" className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 id="facts-title" className="sr-only">
        {t('trekPage.keyFacts')}
      </h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label} className="space-y-0.5">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-medium">{value}</dd>
          </div>
        ))}
        <div className="col-span-2 space-y-1.5 sm:col-span-3">
          <dt className="text-xs text-muted-foreground">{t('trek.bestMonths')}</dt>
          <dd>
            <MonthStrip months={trek.bestMonths} />
          </dd>
        </div>
      </dl>
    </section>
  );
}
