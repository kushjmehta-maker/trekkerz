import Link from 'next/link';
import { OperatorStatusBadges, RatingLine } from '@/components/operators/operator-parts';
import type { TrekOperatorOffer } from '@/lib/data/operators';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { disclosedCount, SAFETY_FIELDS, type SafetyField } from '@/lib/operators/disclosure';
import { isDisclosed, safetyValue } from '@/lib/operators/format';
import { cn } from 'cn';

function cheapestOpen(offer: TrekOperatorOffer) {
  const open = offer.batches.filter((b) => b.status === 'open' && b.seatsLeft > 0);
  if (open.length === 0) return null;
  return open.reduce((min, b) => (b.price.amountMinor < min.price.amountMinor ? b : min)).price;
}

function SafetyCell({ offer, field, short = false }: { offer: TrekOperatorOffer; field: SafetyField; short?: boolean }) {
  const safety = offer.operator.safety;
  const disclosed = isDisclosed(safety, field);
  const text = safetyValue(safety, field);
  return (
    <span className={cn(!disclosed && 'text-muted-foreground', short && 'line-clamp-4')} title={short ? text : undefined}>
      {text}
    </span>
  );
}

/**
 * Operators side by side for one trek. Order comes from `rankOperators` (disclosure completeness,
 * then next departure); sponsorship is only ever a label.
 */
export function CompareTable({ offers, trekName }: { offers: TrekOperatorOffer[]; trekName: string }) {
  const rows: { label: string; render: (offer: TrekOperatorOffer) => React.ReactNode }[] = [
    {
      label: t('trekOperators.columns.nextDeparture'),
      render: (o) => (o.nextDeparture ? formatDate(o.nextDeparture) : <span className="text-muted-foreground">{t('trekOperators.noDeparture')}</span>),
    },
    {
      label: t('trekOperators.columns.price'),
      render: (o) => {
        const price = cheapestOpen(o);
        return price ? formatMoney(price.amountMinor, price.currency) : <span className="text-muted-foreground">{t('trekOperators.noDeparture')}</span>;
      },
    },
    { label: t('trekOperators.columns.batchSize'), render: (o) => <SafetyCell offer={o} field="maxBatchSize" /> },
    { label: t('trekOperators.columns.guideRatio'), render: (o) => <SafetyCell offer={o} field="trekkersPerGuide" /> },
    {
      label: t('trekOperators.columns.safetyKit'),
      render: (o) => (
        <ul className="space-y-0.5">
          <li>
            {t('trekOperators.oxygen')}: <SafetyCell offer={o} field="carriesOxygen" />
          </li>
          <li>
            {t('trekOperators.satPhone')}: <SafetyCell offer={o} field="carriesSatPhone" />
          </li>
          <li>
            {t('trekOperators.firstAid')}: <SafetyCell offer={o} field="firstAidLevel" />
          </li>
        </ul>
      ),
    },
    { label: t('trekOperators.columns.insurance'), render: (o) => <SafetyCell offer={o} field="insuranceIncluded" /> },
    { label: t('trekOperators.columns.cancellation'), render: (o) => <SafetyCell offer={o} field="cancellationPolicy" short /> },
    { label: t('trekOperators.columns.rating'), render: (o) => <RatingLine avg={o.operator.ratingAvg} count={o.operator.ratingCount} /> },
    {
      label: t('operatorSafety.title'),
      render: (o) => t('operatorsPage.disclosure', { count: disclosedCount(o.operator.safety), total: SAFETY_FIELDS.length }),
    },
  ];

  return (
    <div className="relative overflow-x-auto rounded-card border bg-card">
      <table className="w-full min-w-[36rem] border-separate border-spacing-0 text-left text-sm">
        <caption className="sr-only">{t('trekOperators.title', { trek: trekName })}</caption>
        <thead>
          <tr>
            <td className="sticky left-0 z-10 w-36 border-b bg-card" />
            {offers.map((offer, index) => (
              <th key={offer.operator.id} scope="col" className="min-w-52 border-b p-4 align-top font-normal">
                <span className="block text-xs text-muted-foreground">#{index + 1}</span>
                <Link href={`/operators/${offer.operator.slug}`} className="font-display text-lg font-semibold decoration-1 underline-offset-[0.18em] hover:text-brand hover:underline">
                  {offer.operator.name}
                </Link>
                <span className="mt-1 block">
                  <OperatorStatusBadges verified={offer.operator.verified} sponsored={offer.operator.sponsored} />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="sticky left-0 z-10 border-b bg-card py-3 pr-3 pl-4 align-top text-xs font-medium text-muted-foreground">
                {row.label}
              </th>
              {offers.map((offer) => (
                <td key={offer.operator.id} className="border-b p-3 align-top">
                  {row.render(offer)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
