import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { reviewRevisionAction } from '@/app/admin/actions';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { DecisionForm } from '@/components/admin/decision-form';
import { Contributor, formatFieldValue, GpxPreview, ItineraryList } from '@/components/admin/review-parts';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { getCurrentUser } from '@/lib/auth/session';
import { mapStyleUrl } from '@/lib/env';
import { t, type MessageKey } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import type { RevisionDiff } from '@/lib/treks/revisions';

export const metadata: Metadata = { title: t('review.navEdits'), robots: { index: false } };

export default function RevisionPage({ params }: PageProps<'/admin/revisions/[id]'>) {
  return (
    <AdminShell>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <AdminFrame area="content" path="/admin/revisions">
          <Revision params={params} />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

async function Revision({ params }: { params: PageProps<'/admin/revisions/[id]'>['params'] }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data: revision } = await supabase
    .from('trek_revisions')
    .select(
      `id, diff, note, status, created_at, base_updated_at, editor_id, gpx_track_id,
       editor:profiles!trek_revisions_editor_id_fkey(display_name, tier),
       treks(id, name, slug, updated_at, summary, difficulty, max_altitude_m, distance_km, best_months, start_point_name,
         permits_text, access_text, medical_help_text, network_text, safety_notes,
         trek_days(day_number, title, distance_km, start_alt_m, end_alt_m, description))`,
    )
    .eq('id', id)
    .maybeSingle();
  if (!revision?.treks) notFound();

  const trek = revision.treks;
  const diff = revision.diff as RevisionDiff;
  const { data: track } = revision.gpx_track_id
    ? await supabase.from('gpx_tracks').select('geojson').eq('id', revision.gpx_track_id).maybeSingle()
    : { data: null };
  const changedSince = revision.base_updated_at && trek.updated_at > revision.base_updated_at;
  const currentDays = [...trek.trek_days].sort((a, b) => a.day_number - b.day_number);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">
          {t('contribute.editOf', { name: '' })}
          <Link href={`/treks/${trek.slug}`} className="text-primary hover:underline">
            {trek.name}
          </Link>
        </h1>
        <Contributor author={revision.editor} date={revision.created_at} />
        {revision.note ? <p className="rounded-lg bg-muted p-3 text-sm">{revision.note}</p> : null}
      </header>

      {changedSince ? (
        <Alert variant="warning">
          <AlertDescription>{t('review.pageChanged')}</AlertDescription>
        </Alert>
      ) : null}

      {Object.keys(diff.fields ?? {}).length > 0 ? (
        <div className="overflow-x-auto rounded-card border">
          <table className="w-full min-w-[36rem] text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th scope="col" className="w-40 p-3 text-left font-medium">{t('review.field')}</th>
                <th scope="col" className="p-3 text-left font-medium">{t('review.current')}</th>
                <th scope="col" className="p-3 text-left font-medium">{t('review.proposed')}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(diff.fields).map(([key, value]) => (
                <tr key={key} className="border-t align-top">
                  <th scope="row" className="p-3 text-left font-medium text-muted-foreground">
                    {t(`review.fields.${key}` as MessageKey)}
                  </th>
                  <td className="p-3 whitespace-pre-line text-muted-foreground line-through decoration-destructive/50">
                    {formatFieldValue(key, trek[key as keyof typeof trek])}
                  </td>
                  <td className="p-3 whitespace-pre-line">{formatFieldValue(key, value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {diff.days ? (
        <section className="space-y-3" aria-labelledby="days-diff">
          <h2 id="days-diff" className="text-lg font-semibold">{t('review.itineraryChanged')}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">{t('review.currentItinerary')}</h3>
              <ItineraryList days={currentDays} />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-medium">{t('review.proposedItinerary')}</h3>
              <ItineraryList days={diff.days} />
            </div>
          </div>
        </section>
      ) : null}

      {track ? (
        <section className="space-y-3" aria-labelledby="gpx-diff">
          <h2 id="gpx-diff" className="text-lg font-semibold">{t('review.gpxTrack')}</h2>
          <GpxPreview geojson={track.geojson} styleUrl={mapStyleUrl()} name={trek.name} />
        </section>
      ) : null}

      {revision.status !== 'pending' ? (
        <p className="text-muted-foreground">{t(`contribute.status.${revision.status}`)}</p>
      ) : revision.editor_id === user?.id ? (
        <p className="text-muted-foreground">{t('review.ownWork')}</p>
      ) : (
        <DecisionForm
          action={reviewRevisionAction}
          hidden={{ id: revision.id }}
          approveLabel={t('review.approve')}
          rejectLabel={t('review.reject')}
          noteLabel={t('review.decisionNote')}
        />
      )}
    </div>
  );
}
