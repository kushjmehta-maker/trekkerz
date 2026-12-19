import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Download, UserRound } from 'lucide-react';
import { deleteCertification, deleteTrekLog } from '@/app/account/logbook/actions';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { CertForm } from '@/components/logbook/cert-form';
import { AddEvidenceForm, DeleteEntryButton } from '@/components/logbook/entry-actions';
import { LogForm } from '@/components/logbook/log-form';
import { EntryItem, StatsGrid, StatusBadge } from '@/components/logbook/logbook-parts';
import { ShareProfileButton } from '@/components/logbook/share-profile';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { LOG_SELECT, toLogbookEntry } from '@/lib/data/profiles';
import { getListedOperators } from '@/lib/data/operators';
import { getTrekSummaries } from '@/lib/data/treks';
import { siteUrl } from '@/lib/env';
import { t } from '@/lib/i18n';
import { logbookStats, sortByRecent } from '@/lib/logbook/stats';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: t('logbook.pageTitle'),
  robots: { index: false },
};

export default function LogbookPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <Breadcrumbs items={[{ label: t('account.title'), href: '/account' }, { label: t('logbook.title') }]} />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{t('logbook.pageTitle')}</h1>
        <p className="text-muted-foreground">{t('logbook.intro')}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-card" />}>
        <LogbookContent />
      </Suspense>
    </div>
  );
}

async function LogbookContent() {
  const user = await requireUser('/account/logbook');
  const supabase = await createClient();
  const [logs, certs, treks, operators] = await Promise.all([
    supabase.from('trek_logs').select(LOG_SELECT).eq('user_id', user.id).order('start_date', { ascending: false }),
    supabase
      .from('certifications')
      .select('id, type, issuer, year, verification_status')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    getTrekSummaries(),
    getListedOperators(),
  ]);
  const entries = sortByRecent((logs.data ?? []).map(toLogbookEntry));
  const stats = logbookStats(entries);
  const trekOptions = treks
    .map((trek) => ({ id: trek.id, name: trek.name, regionName: trek.regionName, maxAltitudeM: trek.maxAltitudeM }))
    .sort((a, b) => a.regionName.localeCompare(b.regionName) || a.name.localeCompare(b.name));
  const profilePath = `/u/${user.profile.handle}`;

  return (
    <>
      <Card>
        <CardContent className="space-y-5">
          <StatsGrid stats={stats} />
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={profilePath}>
                <UserRound aria-hidden="true" />
                {t('logbook.viewProfile')}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <a href={`${profilePath}/cv.pdf`} download>
                <Download aria-hidden="true" />
                {t('logbook.downloadCv')}
              </a>
            </Button>
            <ShareProfileButton url={`${siteUrl()}${profilePath}`} title={user.profile.display_name} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('logbook.addTitle')}</h2>
        </CardHeader>
        <CardContent>
          <LogForm userId={user.id} treks={trekOptions} operators={operators.map((o) => ({ id: o.id, name: o.name }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('logbook.listTitle')}</h2>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('logbook.empty')}</p>
          ) : (
            <ul className="divide-y">
              {entries.map((entry) => (
                <EntryItem
                  key={entry.id}
                  entry={entry}
                  actions={
                    entry.status === 'verified' ? null : (
                      <div className="space-y-2">
                        {entry.status === 'rejected' ? (
                          <p className="text-sm text-muted-foreground">{t('logbook.rejectedHelp')}</p>
                        ) : null}
                        <div className="flex flex-wrap items-start gap-2">
                          {entry.status === 'self' || entry.status === 'rejected' ? (
                            <AddEvidenceForm logId={entry.id} userId={user.id} />
                          ) : null}
                          <DeleteEntryButton
                            id={entry.id}
                            label={t('logbook.deleteLabel', { name: entry.name })}
                            action={deleteTrekLog}
                          />
                        </div>
                      </div>
                    )
                  }
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card id="certificates">
        <CardHeader>
          <h2 className="font-semibold">{t('logbook.certsTitle')}</h2>
          <CardDescription>{t('logbook.certsIntro')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {(certs.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('logbook.certsEmpty')}</p>
          ) : (
            <ul className="divide-y">
              {(certs.data ?? []).map((cert) => {
                const name = t(`logbook.certTypes.${cert.type}`);
                return (
                  <li key={cert.id} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0">
                    <div>
                      <p className="font-medium">{name}</p>
                      <p className="text-sm text-muted-foreground">
                        {[cert.issuer, cert.year].filter(Boolean).join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={cert.verification_status} />
                      {cert.verification_status === 'verified' ? null : (
                        <DeleteEntryButton
                          id={cert.id}
                          label={t('logbook.deleteLabel', { name })}
                          action={deleteCertification}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <CertForm userId={user.id} />
        </CardContent>
      </Card>
    </>
  );
}
