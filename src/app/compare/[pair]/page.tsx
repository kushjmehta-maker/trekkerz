import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { SampleBanner } from '@/components/common/sample-banner';
import { PageHead } from '@/components/layout/page-head';
import { JsonLd } from '@/components/seo/json-ld';
import { MonthStrip } from '@/components/treks/key-facts';
import { ComparePageSkeleton } from '@/components/treks/page-skeletons';
import { Card, CardContent } from '@/components/ui/card';
import { getTrekSummaries } from '@/lib/data/treks';
import { siteUrl } from '@/lib/env';
import { difficultyLabel, formatAltitude, formatKm } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { compareHighlights, parseComparePair, suggestedComparePairs } from '@/lib/treks/compare';
import { breadcrumbJsonLd, isIndexable } from '@/lib/treks/seo';
import type { TrekSummary } from '@/lib/treks/types';

/** Prerender each trek against its closest matches; any other valid pair renders on first request. */
export async function generateStaticParams() {
  const pairs = suggestedComparePairs(await getTrekSummaries());
  return pairs.length ? pairs.map((pair) => ({ pair })) : [{ pair: 'none-vs-none' }];
}

async function loadPair(pair: string) {
  const parsed = parseComparePair(pair);
  if (!parsed) return null;
  const treks = await getTrekSummaries();
  const a = treks.find((trek) => trek.slug === parsed.a);
  const b = treks.find((trek) => trek.slug === parsed.b);
  return a && b ? { a, b, canonical: parsed.canonical } : null;
}

export async function generateMetadata({ params }: PageProps<'/compare/[pair]'>): Promise<Metadata> {
  const loaded = await loadPair((await params).pair);
  if (!loaded) return { title: t('notFound.title'), robots: { index: false } };
  const { a, b, canonical } = loaded;
  const title = t('compare.title', { a: a.name, b: b.name });
  const description = t('compare.metaDescription', { a: a.name, b: b.name });
  return {
    title,
    description,
    alternates: { canonical: `/compare/${canonical}` },
    openGraph: { title, description, url: `/compare/${canonical}`, siteName: t('app.name') },
    robots: isIndexable(a) && isIndexable(b) ? undefined : { index: false, follow: true },
  };
}

export default function ComparePage({ params }: PageProps<'/compare/[pair]'>) {
  return (
    <Suspense fallback={<ComparePageSkeleton />}>
      <CompareContent params={params} />
    </Suspense>
  );
}

async function CompareContent({ params }: { params: PageProps<'/compare/[pair]'>['params'] }) {
  const { pair } = await params;
  const loaded = await loadPair(pair);
  if (!loaded) notFound();
  const { a, b, canonical } = loaded;
  if (pair !== canonical) permanentRedirect(`/compare/${canonical}`);

  const price = (trek: TrekSummary) =>
    trek.fromPrice ? t('trek.priceFrom', { price: formatMoney(trek.fromPrice.amountMinor, trek.fromPrice.currency) }) : t('trek.noBatches');
  const rows: Array<[string, (trek: TrekSummary) => React.ReactNode]> = [
    [t('trek.region'), (trek) => trek.regionName],
    [t('trek.difficultyLabel'), (trek) => t('trek.difficultyValue', { level: trek.difficulty, label: difficultyLabel(trek.difficulty) })],
    [t('trek.maxAltitude'), (trek) => formatAltitude(trek.maxAltitudeM)],
    [t('trek.duration'), (trek) => (trek.durationDays ? t('trek.days', { count: trek.durationDays }) : '-')],
    [t('trek.distance'), (trek) => (trek.distanceKm ? t('trek.distanceValue', { km: formatKm(trek.distanceKm) }) : '-')],
    [t('trek.bestMonths'), (trek) => <MonthStrip months={trek.bestMonths} />],
    [t('trek.price'), price],
  ];
  const title = t('compare.title', { a: a.name, b: b.name });

  return (
    <div className="wrap max-w-[60rem] space-y-16 pb-8 md:space-y-20">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          ...breadcrumbJsonLd([
            { name: 'Treks', url: `${siteUrl()}/treks` },
            { name: title, url: `${siteUrl()}/compare/${canonical}` },
          ]),
        }}
      />
      <PageHead
        className="pb-0 md:pb-0"
        before={
          <>
            <Breadcrumbs items={[{ label: t('nav.treks'), href: '/treks' }, { label: title }]} />
            {a.isSample || b.isSample ? <SampleBanner /> : null}
          </>
        }
        title={title}
        lead={t('compare.intro', { a: a.name, b: b.name })}
      />

      <section aria-labelledby="highlights-title" className="space-y-6">
        <h2 id="highlights-title" className="text-3xl leading-tight md:text-[2.5rem]">
          {t('compare.highlights')}
        </h2>
        <ul className="max-w-[65ch] list-disc space-y-2 pl-5 text-lg marker:text-brand">
          {compareHighlights(a, b).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="table-title" className="space-y-6">
        <h2 id="table-title" className="text-3xl leading-tight md:text-[2.5rem]">
          {t('compare.table')}
        </h2>
        <div className="relative overflow-x-auto rounded-card border bg-card">
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="bg-paper-2">
              <tr>
                <th scope="col" className="w-1/4 p-3 text-left font-medium text-muted-foreground">
                  {t('compare.attribute')}
                </th>
                {[a, b].map((trek) => (
                  <th key={trek.id} scope="col" className="p-4 text-left">
                    <Link href={`/treks/${trek.slug}`} className="font-display text-lg font-semibold decoration-1 underline-offset-[0.18em] hover:text-brand hover:underline">
                      {trek.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, render]) => (
                <tr key={label} className="border-t">
                  <th scope="row" className="p-4 text-left font-medium text-muted-foreground">
                    {label}
                  </th>
                  <td className="p-4 align-top">{render(a)}</td>
                  <td className="p-4 align-top">{render(b)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {[a, b].map((trek) => (
            <Link key={trek.id} href={`/treks/${trek.slug}/operators`} className="font-medium text-primary underline-offset-4 hover:underline">
              {t('compare.operatorsFor', { name: trek.name })}
            </Link>
          ))}
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {[a, b].map((trek) => (
          <Card key={trek.id} className="py-6">
            <CardContent className="space-y-3 px-6">
              <p className="text-ink-2">{trek.summary}</p>
              <Link href={`/treks/${trek.slug}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                {t('compare.viewTrek', { name: trek.name })}
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{t('safety.disclaimer')}</p>
    </div>
  );
}
