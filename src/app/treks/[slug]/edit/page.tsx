import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { TrekContentForm } from '@/components/contribute/trek-content-form';
import { VerifiedOnly } from '@/components/contribute/verified-only';
import { Skeleton } from '@/components/ui/skeleton';
import { tierAtLeast } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { mapStyleUrl } from '@/lib/env';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('contribute.suggestEdit'), robots: { index: false } };

const text = (v: string | number | null | undefined) => (v == null ? '' : String(v));

export default function EditTrekPage({ params }: PageProps<'/treks/[slug]/edit'>) {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
      <Suspense fallback={<Skeleton className="h-[40rem] w-full rounded-card" />}>
        <EditTrek params={params} />
      </Suspense>
    </div>
  );
}

async function EditTrek({ params }: { params: PageProps<'/treks/[slug]/edit'>['params'] }) {
  const { slug } = await params;
  const user = await requireUser(`/treks/${slug}/edit`);
  if (!tierAtLeast(user.profile.tier, 'verified_trekker')) return <VerifiedOnly />;

  const supabase = await createClient();
  const { data: trek } = await supabase
    .from('treks')
    .select(
      `id, slug, name, status, start_lnglat, summary, difficulty, max_altitude_m, distance_km, best_months,
       start_point_name, permits_text, access_text, medical_help_text, network_text, safety_notes,
       trek_days(day_number, title, distance_km, start_alt_m, end_alt_m, description)`,
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!trek) notFound();

  return (
    <>
      <Breadcrumbs
        items={[
          { label: t('nav.treks'), href: '/treks' },
          { label: trek.name, href: `/treks/${trek.slug}` },
          { label: t('contribute.suggestEdit') },
        ]}
      />
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t('contribute.editTitle', { name: trek.name })}</h1>
        <p className="text-muted-foreground">{t('contribute.editIntro')}</p>
      </header>
      <TrekContentForm
        mode="edit"
        userId={user.id}
        styleUrl={mapStyleUrl()}
        trekId={trek.id}
        trekName={trek.name}
        trekSlug={trek.slug}
        start={Array.isArray(trek.start_lnglat) ? (trek.start_lnglat as [number, number]) : null}
        initial={{
          summary: trek.summary,
          difficulty: String(trek.difficulty),
          maxAltitudeM: text(trek.max_altitude_m),
          distanceKm: text(trek.distance_km),
          bestMonths: trek.best_months.map(String),
          startPointName: text(trek.start_point_name),
          permitsText: text(trek.permits_text),
          accessText: text(trek.access_text),
          medicalHelpText: text(trek.medical_help_text),
          networkText: text(trek.network_text),
          safetyNotes: text(trek.safety_notes),
          days: [...trek.trek_days]
            .sort((a, b) => a.day_number - b.day_number)
            .map((d) => ({
              title: d.title,
              distanceKm: text(d.distance_km),
              startAltM: text(d.start_alt_m),
              endAltM: text(d.end_alt_m),
              description: text(d.description),
            })),
        }}
      />
    </>
  );
}
