import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TrekContentForm } from '@/components/contribute/trek-content-form';
import { VerifiedOnly } from '@/components/contribute/verified-only';
import { Skeleton } from '@/components/ui/skeleton';
import { tierAtLeast } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { getRegions } from '@/lib/data/treks';
import { mapStyleUrl } from '@/lib/env';
import { t } from '@/lib/i18n';
import { emptyDay } from '@/lib/treks/day-form';

export const metadata: Metadata = { title: t('contribute.newTitle'), robots: { index: false } };

export default function NewTrekPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t('contribute.newTitle')}</h1>
        <p className="text-muted-foreground">{t('contribute.newIntro')}</p>
      </header>
      <Suspense fallback={<Skeleton className="h-[40rem] w-full rounded-card" />}>
        <NewTrek />
      </Suspense>
    </div>
  );
}

async function NewTrek() {
  const user = await requireUser('/contribute/new');
  if (!tierAtLeast(user.profile.tier, 'verified_trekker')) return <VerifiedOnly />;
  const regions = await getRegions();

  return (
    <TrekContentForm
      mode="new"
      userId={user.id}
      styleUrl={mapStyleUrl()}
      regions={regions.map((r) => ({ id: r.id, name: r.name }))}
      initial={{
        name: '',
        regionId: '',
        startLat: '',
        startLng: '',
        summary: '',
        difficulty: '2',
        maxAltitudeM: '',
        distanceKm: '',
        bestMonths: [],
        startPointName: '',
        permitsText: '',
        accessText: '',
        medicalHelpText: '',
        networkText: '',
        safetyNotes: '',
        days: [emptyDay()],
      }}
    />
  );
}
