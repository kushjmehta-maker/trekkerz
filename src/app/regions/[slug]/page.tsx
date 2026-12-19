import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Phone } from 'lucide-react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { SampleBanner } from '@/components/common/sample-banner';
import { PageHead } from '@/components/layout/page-head';
import { RegionPageSkeleton } from '@/components/treks/page-skeletons';
import { TrekCard } from '@/components/treks/trek-card';
import { getRegions, getTrekSummaries } from '@/lib/data/treks';
import { t } from '@/lib/i18n';

export async function generateStaticParams() {
  const regions = await getRegions();
  return regions.length ? regions.map((region) => ({ slug: region.slug })) : [{ slug: 'none' }];
}

async function loadRegion(slug: string) {
  const [regions, treks] = await Promise.all([getRegions(), getTrekSummaries()]);
  const region = regions.find((r) => r.slug === slug);
  return region ? { region, treks: treks.filter((trek) => trek.regionSlug === slug) } : null;
}

export async function generateMetadata({ params }: PageProps<'/regions/[slug]'>): Promise<Metadata> {
  const loaded = await loadRegion((await params).slug);
  if (!loaded) return { title: t('notFound.title'), robots: { index: false } };
  return {
    title: t('regionPage.title', { region: loaded.region.name }),
    description: t('regionPage.description', { region: loaded.region.name }),
    alternates: { canonical: `/regions/${loaded.region.slug}` },
  };
}

export default function RegionPage({ params }: PageProps<'/regions/[slug]'>) {
  return (
    <Suspense fallback={<RegionPageSkeleton />}>
      <RegionContent params={params} />
    </Suspense>
  );
}

async function RegionContent({ params }: { params: PageProps<'/regions/[slug]'>['params'] }) {
  const loaded = await loadRegion((await params).slug);
  if (!loaded) notFound();
  const { region, treks } = loaded;

  return (
    <div className="wrap space-y-10">
      <PageHead
        className="pb-0 md:pb-0"
        before={<Breadcrumbs items={[{ label: t('nav.treks'), href: '/treks' }, { label: region.name }]} />}
        title={t('regionPage.title', { region: region.name })}
        lead={t('regionPage.description', { region: region.name })}
      >
        <Link
          href={`/treks?region=${region.slug}`}
          className="inline-block font-medium text-primary underline decoration-1 underline-offset-4 hover:decoration-2"
        >
          {t('regionPage.filterLink', { region: region.name })}
        </Link>
      </PageHead>

      {treks.some((trek) => trek.isSample) ? <SampleBanner /> : null}

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-6">
        {treks.map((trek) => (
          <li key={trek.id}>
            <TrekCard trek={trek} headingLevel={2} />
          </li>
        ))}
      </ul>

      <section aria-labelledby="emergency-title" className="space-y-4 rounded-card bg-paper-2 p-6 md:p-10">
        <h2 id="emergency-title" className="flex items-center gap-3 text-3xl">
          <Phone className="size-6 text-brand" aria-hidden="true" />
          {t('regionPage.emergency')}
        </h2>
        <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {region.emergency.numbers.map((entry) => (
            <li key={`${entry.label}-${entry.number}`}>
              {entry.label}:{' '}
              <a href={`tel:${entry.number}`} className="font-semibold underline underline-offset-2">
                {entry.number}
              </a>
            </li>
          ))}
        </ul>
        {region.emergency.note ? <p className="text-sm text-muted-foreground">{region.emergency.note}</p> : null}
      </section>
    </div>
  );
}
