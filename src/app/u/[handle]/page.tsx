import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Download, MapPin } from 'lucide-react';
import { ReportButton } from '@/components/common/report-button';
import { TierBadge } from '@/components/common/tier-badge';
import { BadgeList, EntryItem, StatsGrid } from '@/components/logbook/logbook-parts';
import { ShareProfileButton } from '@/components/logbook/share-profile';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getPublicProfile, type PublicProfile } from '@/lib/data/profiles';
import { siteUrl } from '@/lib/env';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import type { ContributionCounts } from '@/lib/logbook/badges';

const HANDLE = /^[a-z0-9_]{3,30}$/;

async function loadProfile(params: PageProps<'/u/[handle]'>['params']): Promise<PublicProfile | null> {
  const { handle } = await params;
  return HANDLE.test(handle) ? getPublicProfile(handle) : null;
}

export async function generateMetadata({ params }: PageProps<'/u/[handle]'>): Promise<Metadata> {
  const profile = await loadProfile(params);
  if (!profile) return { title: t('publicProfile.notFoundTitle'), robots: { index: false } };
  const title = t('publicProfile.title', { name: profile.displayName, handle: profile.handle });
  const description = t('publicProfile.description', {
    name: profile.displayName,
    treks: profile.stats.treks,
    verified: profile.stats.verifiedTreks,
  });
  return {
    title,
    description,
    alternates: { canonical: `/u/${profile.handle}` },
    openGraph: { type: 'profile', title, description, url: `/u/${profile.handle}`, siteName: t('app.name') },
    // Shareable by link, but kept out of search results: people did not sign up to be indexed.
    robots: { index: false, follow: false },
  };
}

export default function PublicProfilePage({ params }: PageProps<'/u/[handle]'>) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent params={params} />
    </Suspense>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <Skeleton className="h-24 w-full rounded-card" />
      <Skeleton className="h-40 w-full rounded-card" />
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
  );
}

const COUNT_KEYS: (keyof Omit<ContributionCounts, 'questions'>)[] = [
  'publishedPages',
  'approvedEdits',
  'verifiedGpx',
  'answers',
  'acceptedAnswers',
  'conditionReports',
];

async function ProfileContent({ params }: { params: PageProps<'/u/[handle]'>['params'] }) {
  const profile = await loadProfile(params);
  if (!profile) notFound();

  const path = `/u/${profile.handle}`;
  const initials = profile.displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-10 px-4 py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <Avatar className="size-16 text-lg">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold">{profile.displayName}</h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span>@{profile.handle}</span>
              {profile.homeCity ? (
                <span className="flex items-center gap-1">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {profile.homeCity}
                </span>
              ) : null}
              <span>{t('publicProfile.memberSince', { date: formatDate(profile.createdAt) })}</span>
            </p>
            <TierBadge tier={profile.tier} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href={`${path}/cv.pdf`} download>
              <Download aria-hidden="true" />
              {t('logbook.downloadCv')}
            </a>
          </Button>
          <ShareProfileButton url={`${siteUrl()}${path}`} title={profile.displayName} />
          <ReportButton entityType="profile" entityId={profile.userId} />
        </div>
      </header>

      {profile.bio ? <p className="max-w-prose whitespace-pre-line">{profile.bio}</p> : null}

      <section aria-labelledby="stats-heading" className="space-y-4">
        <h2 id="stats-heading" className="text-lg font-semibold">
          {t('publicProfile.statsTitle')}
        </h2>
        <StatsGrid stats={profile.stats} />
      </section>

      <section aria-labelledby="badges-heading" className="space-y-4">
        <h2 id="badges-heading" className="text-lg font-semibold">
          {t('publicProfile.badgesTitle')}
        </h2>
        <BadgeList badges={profile.badges} />
      </section>

      <section aria-labelledby="contributions-heading" className="space-y-4">
        <h2 id="contributions-heading" className="text-lg font-semibold">
          {t('publicProfile.contributionsTitle')}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {COUNT_KEYS.map((key) => (
            <div key={key} className="rounded-lg border p-3">
              <dt className="text-xs text-muted-foreground">{t(`publicProfile.contributions.${key}`)}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{profile.counts[key]}</dd>
            </div>
          ))}
        </dl>
      </section>

      {profile.certifications.length ? (
        <section aria-labelledby="certs-heading" className="space-y-4">
          <h2 id="certs-heading" className="text-lg font-semibold">
            {t('publicProfile.certsTitle')}
          </h2>
          <ul className="space-y-2">
            {profile.certifications.map((cert) => (
              <li key={cert.id} className="text-sm">
                <span className="font-medium">{t(`logbook.certTypes.${cert.type}`)}</span>
                <span className="text-muted-foreground">
                  {' · '}
                  {[cert.issuer, cert.year].filter(Boolean).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="history-heading" className="space-y-4">
        <h2 id="history-heading" className="text-lg font-semibold">
          {t('publicProfile.treksTitle')}
        </h2>
        {profile.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('publicProfile.noTreks')}</p>
        ) : (
          <ul className="divide-y">
            {profile.entries.map((entry) => (
              <EntryItem key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
        <p className="text-sm text-muted-foreground">{t('publicProfile.verifiedNote')}</p>
      </section>
    </div>
  );
}
