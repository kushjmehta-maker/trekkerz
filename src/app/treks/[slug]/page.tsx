import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { SampleBanner } from '@/components/common/sample-banner';
import { JsonLd } from '@/components/seo/json-ld';
import { ConditionReports, Questions } from '@/components/treks/community';
import { SaveTrekIsland, SuggestEditIsland } from '@/components/treks/community-islands';
import { KeyFacts } from '@/components/treks/key-facts';
import { SafetyBlock } from '@/components/treks/safety-block';
import { GearList, GettingThere, Itinerary, MapSection, ProfileSection, Section } from '@/components/treks/trek-sections';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { TrekPageSkeleton } from '@/components/treks/page-skeletons';
import { getTrekCommunity } from '@/lib/data/community';
import { getTrekDetail, getTrekSummaries } from '@/lib/data/treks';
import { mapStyleUrl, siteUrl } from '@/lib/env';
import { difficultyLabel, formatAltitude } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import { comparePairSlug, relatedTreks } from '@/lib/treks/compare';
import { isIndexable, trekJsonLd } from '@/lib/treks/seo';
import type { TrekSummary } from '@/lib/treks/types';

export async function generateStaticParams() {
  const treks = await getTrekSummaries();
  // Cache Components requires at least one entry; with an empty database this renders the 404 page.
  return treks.length ? treks.map((trek) => ({ slug: trek.slug })) : [{ slug: 'none' }];
}

export async function generateMetadata({ params }: PageProps<'/treks/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const trek = await getTrekDetail(slug);
  if (!trek) return { title: t('notFound.title'), robots: { index: false } };

  const title = t('trekPage.metaTitle', {
    name: trek.name,
    days: trek.durationDays ?? '–',
    altitude: formatAltitude(trek.maxAltitudeM),
  });
  const url = `/treks/${trek.slug}`;
  return {
    title,
    description: trek.summary,
    alternates: { canonical: url },
    openGraph: { type: 'article', title, description: trek.summary, url, siteName: t('app.name') },
    twitter: { card: 'summary', title, description: trek.summary },
    robots: isIndexable(trek) ? undefined : { index: false, follow: true },
  };
}

const SECTIONS = ['safety', 'map', 'itinerary', 'gear', 'conditions', 'questions', 'compare'] as const;

// The slug is URL data, so it is read inside <Suspense>: client navigations reuse one shared App Shell
// (the skeleton) for every trek. Prerendered slugs still ship full HTML because their data is cached.
export default function TrekPage({ params }: PageProps<'/treks/[slug]'>) {
  return (
    <Suspense fallback={<TrekPageSkeleton />}>
      <TrekContent params={params} />
    </Suspense>
  );
}

async function TrekContent({ params }: { params: PageProps<'/treks/[slug]'>['params'] }) {
  const { slug } = await params;
  const trek = await getTrekDetail(slug);
  if (!trek) notFound();

  const [allTreks, community] = await Promise.all([getTrekSummaries(), getTrekCommunity(trek.id)]);
  const related = relatedTreks(trek, allTreks, 3);

  return (
    <article id="top" className="mx-auto w-full max-w-4xl space-y-10 px-4 py-6 sm:py-10">
      <JsonLd data={trekJsonLd(trek, siteUrl())} />

      <header className="space-y-4">
        <Breadcrumbs
          items={[
            { label: t('nav.treks'), href: '/treks' },
            { label: trek.regionName, href: `/regions/${trek.regionSlug}` },
            { label: trek.name },
          ]}
        />
        {trek.isSample ? <SampleBanner /> : null}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{trek.name}</h1>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{difficultyLabel(trek.difficulty)}</Badge>
              <Badge variant="secondary">{trek.regionName}</Badge>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Suspense fallback={<Skeleton className="h-8 w-28 rounded-md" />}>
              <SaveTrekIsland trekId={trek.id} slug={trek.slug} />
            </Suspense>
            <Suspense fallback={null}>
              <SuggestEditIsland slug={trek.slug} />
            </Suspense>
          </div>
        </div>
        <p className="text-lg text-muted-foreground">{trek.summary}</p>
      </header>

      <SectionNav hasCompare={related.length > 0} hasMap={Boolean(trek.line || trek.startLngLat)} />

      <KeyFacts trek={trek} />

      <SafetyBlock
        maxAltitudeM={trek.maxAltitudeM}
        safetyNotes={trek.safetyNotes}
        regionName={trek.region.name}
        emergency={trek.region.emergency}
        medicalHelpText={trek.medicalHelpText}
        networkText={trek.networkText}
        updatedAt={trek.updatedAt}
      />

      <MapSection trek={trek} styleUrl={mapStyleUrl()} />
      <ProfileSection trek={trek} />
      <Itinerary trek={trek} />
      <GettingThere trek={trek} />
      <GearList trek={trek} />
      <ConditionReports trekId={trek.id} slug={trek.slug} reports={community.conditions} />
      <Questions trekId={trek.id} slug={trek.slug} questions={community.questions} />
      {related.length > 0 ? <CompareLinks trek={trek} related={related} /> : null}
    </article>
  );
}

function SectionNav({ hasCompare, hasMap }: { hasCompare: boolean; hasMap: boolean }) {
  const sections = SECTIONS.filter((s) => (s !== 'compare' || hasCompare) && (s !== 'map' || hasMap));
  return (
    <nav
      aria-label={t('trekPage.onThisPage')}
      className="sticky top-14 z-30 -mx-4 border-y bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80"
    >
      <ul className="flex gap-1 overflow-x-auto py-2 text-sm whitespace-nowrap">
        {sections.map((id) => (
          <li key={id}>
            <a href={`#${id}`} className="inline-block rounded-md px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
              {t(`trekPage.nav.${id}` as MessageKey)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function CompareLinks({ trek, related }: { trek: TrekSummary; related: TrekSummary[] }) {
  return (
    <Section id="compare" title={t('trekPage.compareTitle')}>
      <ul className="grid gap-3 sm:grid-cols-3">
        {related.map((other) => (
          <li key={other.id}>
            <Link
              href={`/compare/${comparePairSlug(trek.slug, other.slug)}`}
              className="block h-full space-y-1 rounded-xl border bg-card p-4 transition-shadow hover:shadow-md"
            >
              <span className="block font-medium">{t('trekPage.compareLink', { a: trek.name, b: other.name })}</span>
              <span className="block text-xs text-muted-foreground">
                {difficultyLabel(other.difficulty)} · {formatAltitude(other.maxAltitudeM)} ·{' '}
                {t('trek.days', { count: other.durationDays ?? '–' })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
