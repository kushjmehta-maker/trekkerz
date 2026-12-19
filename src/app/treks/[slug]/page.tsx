import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { ReportButton } from '@/components/common/report-button';
import { SaveOfflineButton } from '@/components/offline/save-offline-button';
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
import { StoryProvider } from '@/components/treks/story/story-context';
import { StoryHero } from '@/components/treks/story/story-hero';
import { StoryReel } from '@/components/treks/story/story-reel';
import { getTrekStory } from '@/content/trek-stories';
import { getTrekCommunity } from '@/lib/data/community';
import { getGearPartnersForTrek } from '@/lib/data/gear';
import { getTrekOperatorOffers, type TrekOperatorOffer } from '@/lib/data/operators';
import { OperatorStatusBadges, RatingLine } from '@/components/operators/operator-parts';
import { formatMoney } from '@/lib/money';
import { getTrekDetail, getTrekSummaries } from '@/lib/data/treks';
import { mapStyleUrl, siteUrl } from '@/lib/env';
import { difficultyLabel, formatAltitude, formatDate } from '@/lib/format';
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
    twitter: { card: 'summary_large_image', title, description: trek.summary },
    robots: isIndexable(trek) ? undefined : { index: false, follow: true },
  };
}

const SECTIONS = ['story', 'safety', 'operators', 'map', 'itinerary', 'gear', 'conditions', 'questions', 'compare'] as const;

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

  const [allTreks, community, offers, partners] = await Promise.all([
    getTrekSummaries(),
    getTrekCommunity(trek.id),
    getTrekOperatorOffers(trek.id),
    getGearPartnersForTrek(trek.id),
  ]);
  const related = relatedTreks(trek, allTreks, 3);
  const story = getTrekStory(trek.slug);
  const column = 'wrap max-w-[60rem] space-y-16 md:space-y-24';

  // Treks with their own footage open full-bleed: hero, then the reel, then the reference sections.
  // Content sits in the same 60rem column either way; only the story bands span the page.
  const inColumn = (children: React.ReactNode) => (story ? <div className={column}>{children}</div> : children);

  const page = (
    <article id="top" className={story ? 'space-y-16 pb-8 md:space-y-24' : `${column} pb-8`}>
      <JsonLd data={trekJsonLd(trek, siteUrl())} />
      {story ? <StoryHero trek={trek} story={story} /> : null}

      {inColumn(<>
      <header className={story ? 'space-y-6' : 'space-y-6 pt-10 md:pt-16'}>
        <Breadcrumbs
          items={[
            { label: t('nav.treks'), href: '/treks' },
            { label: trek.regionName, href: `/regions/${trek.regionSlug}` },
            { label: trek.name },
          ]}
        />
        {trek.isSample ? <SampleBanner /> : null}
        <div className="space-y-5">
          <div className="space-y-4">
            {story ? null : <h1 className="text-display-s leading-[1.02] lg:text-display">{trek.name}</h1>}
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
            <ReportButton entityType="trek" entityId={trek.id} />
          </div>
        </div>
        {story ? null : <p className="lead text-ink-2">{trek.summary}</p>}
        <SaveOfflineButton slug={trek.slug} name={trek.name} gpxUrl={trek.gpxDownloadUrl} />
      </header>
      </>)}

      {story ? <StoryReel name={trek.name} chapters={story.chapters} credit={story.credit} /> : null}

      {inColumn(<>
      <div className="space-y-10">
        <SectionNav hasCompare={related.length > 0} hasMap={Boolean(trek.line || trek.startLngLat)} hasStory={Boolean(story)} />
        <KeyFacts trek={trek} />
      </div>

      <SafetyBlock
        maxAltitudeM={trek.maxAltitudeM}
        safetyNotes={trek.safetyNotes}
        regionName={trek.region.name}
        emergency={trek.region.emergency}
        medicalHelpText={trek.medicalHelpText}
        networkText={trek.networkText}
        updatedAt={trek.updatedAt}
      />

      <OperatorsSection trek={trek} offers={offers} />

      <MapSection trek={trek} styleUrl={mapStyleUrl()} story={story} />
      <ProfileSection trek={trek} />
      <Itinerary trek={trek} story={story} />
      <GettingThere trek={trek} />
      <GearList trek={trek} partners={partners} />
      <ConditionReports trekId={trek.id} slug={trek.slug} reports={community.conditions} />
      <Questions trekId={trek.id} slug={trek.slug} questions={community.questions} />
      {related.length > 0 ? <CompareLinks trek={trek} related={related} /> : null}
      </>)}
    </article>
  );

  return story ? <StoryProvider items={story.items}>{page}</StoryProvider> : page;
}

function SectionNav({ hasCompare, hasMap, hasStory }: { hasCompare: boolean; hasMap: boolean; hasStory: boolean }) {
  const sections = SECTIONS.filter(
    (s) => (s !== 'compare' || hasCompare) && (s !== 'map' || hasMap) && (s !== 'story' || hasStory),
  );
  return (
    <nav
      aria-label={t('trekPage.onThisPage')}
      className="sticky top-16 z-30 border-y bg-paper"
    >
      <ul className="-mx-3 flex gap-1 overflow-x-auto py-2 text-sm whitespace-nowrap">
        {sections.map((id) => (
          <li key={id}>
            <a href={`#${id}`} className="inline-block rounded-md px-3 py-1.5 text-ink-2 hover:bg-paper-2 hover:text-ink active:bg-paper-3">
              {t(`trekPage.nav.${id}` as MessageKey)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function OperatorsSection({ trek, offers }: { trek: TrekSummary; offers: TrekOperatorOffer[] }) {
  return (
    <Section id="operators" title={t('trekOperators.sectionTitle')}>
      {offers.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('trekOperators.noOperators')}</p>
      ) : (
        <div className="space-y-4">
          <p className="max-w-[65ch] text-muted-foreground">{t('trekOperators.intro')}</p>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4">
            {offers.slice(0, 3).map(({ operator, batches, nextDeparture }) => {
              const open = batches.filter((b) => b.status === 'open' && b.seatsLeft > 0);
              const from = open.length ? Math.min(...open.map((b) => b.price.amountMinor)) : null;
              return (
                <li key={operator.id} className="space-y-2 rounded-card border bg-card p-5">
                  <Link href={`/operators/${operator.slug}`} className="font-display text-xl font-semibold decoration-1 underline-offset-[0.18em] hover:text-brand hover:underline">
                    {operator.name}
                  </Link>
                  <OperatorStatusBadges verified={operator.verified} sponsored={operator.sponsored} />
                  <RatingLine avg={operator.ratingAvg} count={operator.ratingCount} className="flex" />
                  <p className="text-sm text-muted-foreground">
                    {nextDeparture ? `${t('trekOperators.columns.nextDeparture')}: ${formatDate(nextDeparture)}` : t('trekOperators.noDeparture')}
                  </p>
                  {from !== null && open[0] ? (
                    <p className="font-medium tabular-nums">{formatMoney(from, open[0].price.currency)}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <Link
            href={`/treks/${trek.slug}/operators`}
            className="inline-block font-medium text-primary underline-offset-4 hover:underline"
          >
            {offers.length === 1 ? t('trekOperators.compareOne') : t('trekOperators.compareAll', { count: offers.length })}
          </Link>
        </div>
      )}
    </Section>
  );
}

function CompareLinks({ trek, related }: { trek: TrekSummary; related: TrekSummary[] }) {
  return (
    <Section id="compare" title={t('trekPage.compareTitle')}>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4">
        {related.map((other) => (
          <li key={other.id}>
            <Link
              href={`/compare/${comparePairSlug(trek.slug, other.slug)}`}
              className="block h-full space-y-2 rounded-card border bg-card p-5 transition-[border-color,box-shadow] hover:border-ink/30 hover:shadow-card active:translate-y-px"
            >
              <span className="block font-display text-lg leading-snug font-semibold">{t('trekPage.compareLink', { a: trek.name, b: other.name })}</span>
              <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                <span>{difficultyLabel(other.difficulty)}</span>
                <span className="tabular-nums">{formatAltitude(other.maxAltitudeM)}</span>
                <span>{t('trek.days', { count: other.durationDays ?? '-' })}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
