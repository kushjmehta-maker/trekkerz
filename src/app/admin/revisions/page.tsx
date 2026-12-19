import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { Contributor } from '@/components/admin/review-parts';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('review.editsTitle'), robots: { index: false } };

export default function RevisionsPage({ searchParams }: PageProps<'/admin/revisions'>) {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('review.editsTitle')}</h1>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-card" />}>
        <AdminFrame area="content" path="/admin/revisions">
          <Queue searchParams={searchParams} />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

async function Queue({ searchParams }: { searchParams: PageProps<'/admin/revisions'>['searchParams'] }) {
  const { done } = await searchParams;
  const supabase = await createClient();
  const [revisions, drafts] = await Promise.all([
    supabase
      .from('trek_revisions')
      .select('id, created_at, note, treks(name), editor:profiles!trek_revisions_editor_id_fkey(display_name, tier)')
      .eq('status', 'pending')
      .order('created_at'),
    supabase
      .from('treks')
      .select('id, name, created_at, creator:profiles!treks_created_by_fkey(display_name, tier)')
      .eq('status', 'draft')
      .order('created_at'),
  ]);
  const edits = revisions.data ?? [];
  const newPages = drafts.data ?? [];

  return (
    <div className="space-y-8">
      {done ? (
        <Alert role="status">
          <AlertDescription>{t('review.done')}</AlertDescription>
        </Alert>
      ) : null}
      {edits.length === 0 && newPages.length === 0 ? <p className="text-muted-foreground">{t('review.editsEmpty')}</p> : null}
      {newPages.length > 0 ? (
        <section className="space-y-3" aria-labelledby="new-pages">
          <h2 id="new-pages" className="text-lg font-semibold">
            {t('review.newPages')}
          </h2>
          <ul className="space-y-2">
            {newPages.map((draft) => (
              <li key={draft.id} className="flex flex-wrap items-center justify-between gap-2 rounded-card border bg-card p-4">
                <div className="space-y-1">
                  <p className="font-medium">{draft.name}</p>
                  <Contributor author={draft.creator} date={draft.created_at} />
                </div>
                <Link href={`/admin/drafts/${draft.id}`} className="text-sm font-medium text-primary hover:underline">
                  {t('review.open')}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {edits.length > 0 ? (
        <section className="space-y-3" aria-labelledby="edits">
          <h2 id="edits" className="text-lg font-semibold">
            {t('review.edits')}
          </h2>
          <ul className="space-y-2">
            {edits.map((revision) => (
              <li key={revision.id} className="flex flex-wrap items-center justify-between gap-2 rounded-card border bg-card p-4">
                <div className="space-y-1">
                  <p className="font-medium">{t('contribute.editOf', { name: revision.treks?.name ?? '' })}</p>
                  {revision.note ? <p className="text-sm">{revision.note}</p> : null}
                  <Contributor author={revision.editor} date={revision.created_at} />
                </div>
                <Link href={`/admin/revisions/${revision.id}`} className="text-sm font-medium text-primary hover:underline">
                  {t('review.open')}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
