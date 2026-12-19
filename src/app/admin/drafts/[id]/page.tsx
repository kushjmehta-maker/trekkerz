import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { reviewDraftAction } from '@/app/admin/actions';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { DecisionForm } from '@/components/admin/decision-form';
import { Contributor, formatFieldValue, GpxPreview, ItineraryList } from '@/components/admin/review-parts';
import { Skeleton } from '@/components/ui/skeleton';
import { getCurrentUser } from '@/lib/auth/session';
import { mapStyleUrl } from '@/lib/env';
import { t, type MessageKey } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('review.newPages'), robots: { index: false } };

const FIELDS = [
  'summary',
  'difficulty',
  'max_altitude_m',
  'distance_km',
  'best_months',
  'start_point_name',
  'permits_text',
  'access_text',
  'medical_help_text',
  'network_text',
  'safety_notes',
] as const;

export default function DraftPage({ params }: PageProps<'/admin/drafts/[id]'>) {
  return (
    <AdminShell>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <AdminFrame area="content" path="/admin/revisions">
          <Draft params={params} />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

async function Draft({ params }: { params: PageProps<'/admin/drafts/[id]'>['params'] }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data: trek } = await supabase
    .from('treks')
    .select(
      `id, name, status, created_at, created_by, start_lnglat, regions(name), summary, difficulty, max_altitude_m, distance_km,
       best_months, start_point_name, permits_text, access_text, medical_help_text, network_text, safety_notes,
       creator:profiles!treks_created_by_fkey(display_name, tier),
       trek_days(day_number, title, distance_km, start_alt_m, end_alt_m, description),
       gpx_tracks(geojson, created_at)`,
    )
    .eq('id', id)
    .maybeSingle();
  if (!trek) notFound();
  const track = [...trek.gpx_tracks].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const [lng, lat] = Array.isArray(trek.start_lnglat) ? (trek.start_lnglat as number[]) : [];

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{t('contribute.newPage', { name: trek.name })}</h1>
        <Contributor author={trek.creator} date={trek.created_at} />
        <p className="text-sm text-muted-foreground">
          {trek.regions?.name}
          {lat != null ? ` · ${t('map.coordinates', { lat: lat.toFixed(4), lng: lng.toFixed(4) })}` : ''}
        </p>
      </header>
      <dl className="divide-y rounded-card border">
        {FIELDS.map((key) => (
          <div key={key} className="grid gap-1 p-3 sm:grid-cols-[12rem_1fr]">
            <dt className="text-sm font-medium text-muted-foreground">{t(`review.fields.${key}` as MessageKey)}</dt>
            <dd className="text-sm whitespace-pre-line">{formatFieldValue(key, trek[key])}</dd>
          </div>
        ))}
      </dl>
      <section className="space-y-2" aria-labelledby="draft-days">
        <h2 id="draft-days" className="text-lg font-semibold">{t('review.proposedItinerary')}</h2>
        <ItineraryList days={[...trek.trek_days].sort((a, b) => a.day_number - b.day_number)} />
      </section>
      {track ? (
        <section className="space-y-2" aria-labelledby="draft-gpx">
          <h2 id="draft-gpx" className="text-lg font-semibold">{t('review.gpxTrack')}</h2>
          <GpxPreview geojson={track.geojson} styleUrl={mapStyleUrl()} name={trek.name} />
        </section>
      ) : null}
      {trek.status !== 'draft' ? (
        <p className="text-muted-foreground">{t(`contribute.status.${trek.status}`)}</p>
      ) : trek.created_by === user?.id ? (
        <p className="text-muted-foreground">{t('review.ownWork')}</p>
      ) : (
        <DecisionForm
          action={reviewDraftAction}
          hidden={{ id: trek.id }}
          approveLabel={t('review.publish')}
          rejectLabel={t('review.archive')}
          noteLabel={t('review.decisionNote')}
        />
      )}
    </div>
  );
}
