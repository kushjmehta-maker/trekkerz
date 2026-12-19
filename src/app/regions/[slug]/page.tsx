import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Phone } from 'lucide-react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { SampleBanner } from '@/components/common/sample-banner';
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
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:py-10">
      <header className="space-y-4">
        <Breadcrumbs items={[{ label: t('nav.treks'), href: '/treks' }, { label: region.name }]} />
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('regionPage.title', { region: region.name })}</h1>
        <p className="max-w-2xl text-muted-foreground">{t('regionPage.description', { region: region.name })}</p>
        <Link
          href={`/treks?region=${region.slug}`}
          className="inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {t('regionPage.filterLink', { region: region.name })}
        </Link>
      </header>

      {treks.some((trek) => trek.isSample) ? <SampleBanner /> : null}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {treks.map((trek) => (
          <li key={trek.id}>
            <TrekCard trek={trek} headingLevel={2} />
          </li>
        ))}
      </ul>

      <section aria-labelledby="emergency-title" className="space-y-2 rounded-xl border bg-card p-4">
        <h2 id="emergency-title" className="flex items-center gap-2 font-semibold">
          <Phone className="size-4" aria-hidden="true" />
          {t('regionPage.emergency')}
        </h2>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {region.emergency.numbers.map((entry) => (
            <li key={`${entry.label}-${entry.number}`}>
              {entry.label}:{' '}
              <a href={`tel:${entry.number}`} className="font-semibold underline underline-offset-2">
                {entry.number}
              </a>
            </li>
          ))}
        </ul>
        {region.emergency.note ? <p className="text-xs text-muted-foreground">{region.emergency.note}</p> : null}
      </section>
    </div>
  );
}
