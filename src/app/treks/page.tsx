import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SampleBanner } from '@/components/common/sample-banner';
import { TrekCard } from '@/components/treks/trek-card';
import { TrekFiltersForm } from '@/components/treks/trek-filters';
import { Skeleton } from '@/components/ui/skeleton';
import { getRegions, getTrekSummaries, searchTrekIds } from '@/lib/data/treks';
import { t } from '@/lib/i18n';
import { filterTreks, parseTrekFilters } from '@/lib/treks/filters';

export const metadata: Metadata = {
  title: t('atlas.metaTitle'),
  description: t('atlas.description'),
  // Filtered views share one canonical URL so search engines index a single listing.
  alternates: { canonical: '/treks' },
};

export default function TreksPage({ searchParams }: PageProps<'/treks'>) {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t('atlas.title')}</h1>
        <p className="max-w-2xl text-muted-foreground">{t('atlas.description')}</p>
      </header>
      {/* Filters come from the URL, which is only known per request. */}
      <Suspense fallback={<ListingSkeleton />}>
        <TrekListing searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function TrekListing({ searchParams }: { searchParams: PageProps<'/treks'>['searchParams'] }) {
  const filters = parseTrekFilters(await searchParams);
  const [treks, regions, matches] = await Promise.all([
    getTrekSummaries(),
    getRegions(),
    filters.q ? searchTrekIds(filters.q) : Promise.resolve(undefined),
  ]);
  const results = filterTreks(treks, filters, matches ? new Set(matches) : undefined);

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <aside className="rounded-xl border bg-card p-4 lg:sticky lg:top-20 lg:self-start">
        <TrekFiltersForm regions={regions} filters={filters} />
      </aside>
      <section aria-labelledby="results-count" className="space-y-4">
        {results.some((trek) => trek.isSample) ? <SampleBanner /> : null}
        <h2 id="results-count" className="text-sm font-medium text-muted-foreground" aria-live="polite">
          {results.length === 1 ? t('atlas.oneResult') : t('atlas.results', { count: results.length })}
        </h2>
        {results.length === 0 ? (
          <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">{t('atlas.noResults')}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.map((trek) => (
              <li key={trek.id}>
                <TrekCard trek={trek} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ListingSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <Skeleton className="h-80 rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
