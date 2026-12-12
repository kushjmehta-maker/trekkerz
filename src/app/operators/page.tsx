import type { Metadata } from 'next';
import Link from 'next/link';
import { OperatorStatusBadges, RatingLine } from '@/components/operators/operator-parts';
import { SampleBanner } from '@/components/common/sample-banner';
import { getListedOperators } from '@/lib/data/operators';
import { t } from '@/lib/i18n';
import { disclosedCount, rankOperators, SAFETY_FIELDS } from '@/lib/operators/disclosure';

export const metadata: Metadata = {
  title: t('operatorsPage.title'),
  description: t('operatorsPage.intro'),
  alternates: { canonical: '/operators' },
};

export default async function OperatorsPage() {
  const operators = await getListedOperators();
  const ranked = rankOperators(operators.map((o) => ({ ...o, nextDeparture: null })));

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{t('operatorsPage.title')}</h1>
        <p className="max-w-prose text-muted-foreground">{t('operatorsPage.intro')}</p>
      </div>
      {operators.some((o) => o.isSample) ? <SampleBanner /> : null}
      <ul className="grid gap-4 sm:grid-cols-2">
        {ranked.map((operator) => (
          <li key={operator.id} className="space-y-2 rounded-xl border p-4">
            <h2 className="text-lg font-semibold">
              <Link href={`/operators/${operator.slug}`} className="text-primary underline-offset-4 hover:underline">
                {operator.name}
              </Link>
            </h2>
            <OperatorStatusBadges verified={operator.verified} sponsored={operator.sponsored} />
            <p className="text-sm text-muted-foreground">{operator.regions.map((r) => r.name).join(', ')}</p>
            <RatingLine avg={operator.ratingAvg} count={operator.ratingCount} />
            <p className="text-sm">
              {t('operatorsPage.disclosure', { count: disclosedCount(operator.safety), total: SAFETY_FIELDS.length })}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
