import type { Metadata } from 'next';
import Link from 'next/link';
import { OperatorStatusBadges, RatingLine } from '@/components/operators/operator-parts';
import { SampleBanner } from '@/components/common/sample-banner';
import { PageHead } from '@/components/layout/page-head';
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
    <div className="wrap space-y-8">
      <PageHead className="pb-2 md:pb-4" title={t('operatorsPage.title')} lead={t('operatorsPage.intro')} />
      {operators.some((o) => o.isSample) ? <SampleBanner /> : null}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-6">
        {ranked.map((operator) => (
          <li key={operator.id} className="flex flex-col gap-3 rounded-card border bg-card p-6">
            <h2 className="text-2xl leading-tight">
              <Link href={`/operators/${operator.slug}`} className="decoration-1 underline-offset-[0.18em] hover:text-brand hover:underline">
                {operator.name}
              </Link>
            </h2>
            <OperatorStatusBadges verified={operator.verified} sponsored={operator.sponsored} />
            <p className="text-sm text-muted-foreground">{operator.regions.map((r) => r.name).join(', ')}</p>
            <RatingLine avg={operator.ratingAvg} count={operator.ratingCount} />
            <p className="mt-auto border-t pt-3 text-sm">
              {t('operatorsPage.disclosure', { count: disclosedCount(operator.safety), total: SAFETY_FIELDS.length })}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
