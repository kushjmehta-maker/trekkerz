import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { SampleBanner } from '@/components/common/sample-banner';
import { CompareTable } from '@/components/operators/compare-table';
import { BatchList } from '@/components/operators/operator-parts';
import { Skeleton } from '@/components/ui/skeleton';
import { getTrekOperatorOffers } from '@/lib/data/operators';
import { getTrekDetail, getTrekSummaries } from '@/lib/data/treks';
import { t } from '@/lib/i18n';
import { isIndexable } from '@/lib/treks/seo';
import { onlineBookingEnabled } from '@/lib/payments/config';

export async function generateStaticParams() {
  const treks = await getTrekSummaries();
  return treks.length ? treks.map((trek) => ({ slug: trek.slug })) : [{ slug: 'none' }];
}

export async function generateMetadata({ params }: PageProps<'/treks/[slug]/operators'>): Promise<Metadata> {
  const { slug } = await params;
  const trek = await getTrekDetail(slug);
  if (!trek) return { title: t('notFound.title'), robots: { index: false } };
  const title = t('trekOperators.metaTitle', { trek: trek.name });
  const description = t('trekOperators.metaDescription', { trek: trek.name });
  return {
    title,
    description,
    alternates: { canonical: `/treks/${trek.slug}/operators` },
    openGraph: {
      type: 'website',
      title,
      description,
      url: `/treks/${trek.slug}/operators`,
      siteName: t('app.name'),
      // Share images are not inherited once a page sets its own openGraph, so reuse the trek's card.
      images: [{ url: `/treks/${trek.slug}/opengraph-image`, width: 1200, height: 630, alt: t('share.trekAlt') }],
    },
    robots: isIndexable(trek) ? undefined : { index: false, follow: true },
  };
}

export default function TrekOperatorsPage({ params }: PageProps<'/treks/[slug]/operators'>) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto my-10 h-96 w-full max-w-[72rem] rounded-card" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<'/treks/[slug]/operators'>['params'] }) {
  const { slug } = await params;
  const trek = await getTrekDetail(slug);
  if (!trek) notFound();
  const offers = await getTrekOperatorOffers(trek.id);

  return (
    <div className="wrap max-w-[72rem] space-y-12 pb-8 md:space-y-16">
      <header className="space-y-5 pt-10 md:pt-16">
        <Breadcrumbs
          items={[
            { label: t('nav.treks'), href: '/treks' },
            { label: trek.regionName, href: `/regions/${trek.regionSlug}` },
            { label: trek.name, href: `/treks/${trek.slug}` },
            { label: t('nav.operators') },
          ]}
        />
        <h1 className="max-w-[22ch] text-display-s leading-[1.05]">{t('trekOperators.title', { trek: trek.name })}</h1>
        <p className="lead text-ink-2">{t('trekOperators.intro')}</p>
        {trek.isSample || offers.some((o) => o.operator.isSample) ? <SampleBanner /> : null}
      </header>

      {offers.length === 0 ? (
        <p className="text-muted-foreground">{t('trekOperators.none')}</p>
      ) : (
        <>
          <CompareTable offers={offers} trekName={trek.name} />
          <section aria-labelledby="departures-heading" className="space-y-8">
            <h2 id="departures-heading" className="text-3xl leading-tight md:text-[2.5rem]">
              {t('trekOperators.departures')}
            </h2>
            {offers.map((offer) => (
              <div key={offer.operator.id} className="space-y-3">
                <h3 className="text-xl">
                  <Link href={`/operators/${offer.operator.slug}`} className="decoration-1 underline-offset-[0.18em] hover:text-brand hover:underline">
                    {offer.operator.name}
                  </Link>
                </h3>
                <BatchList
                  batches={offer.batches}
                  operatorId={offer.operator.id}
                  operatorName={offer.operator.name}
                  verified={offer.operator.verified}
                  bookingMethod={offer.operator.bookingMethod}
                  onlineBooking={onlineBookingEnabled()}
                  contactHref={`/operators/${offer.operator.slug}#contact`}
                  showTrek={false}
                />
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
