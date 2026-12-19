import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { ReviewForm } from '@/components/operators/review-form';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { getOperatorBySlug } from '@/lib/data/operators';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('operatorsPage.writeReview'), robots: { index: false } };

export default function ReviewPage({ params }: PageProps<'/operators/[slug]/review'>) {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <ReviewContent params={params} />
      </Suspense>
    </div>
  );
}

async function ReviewContent({ params }: { params: PageProps<'/operators/[slug]/review'>['params'] }) {
  const { slug } = await params;
  const operator = await getOperatorBySlug(slug);
  if (!operator) notFound();
  const user = await requireUser(`/operators/${slug}/review`);

  const supabase = await createClient();
  const [logs, existing] = await Promise.all([
    supabase
      .from('trek_logs')
      .select('id, start_date, end_date, verification_status, operator_id, treks(name)')
      .eq('user_id', user.id)
      .neq('verification_status', 'rejected')
      .not('trek_id', 'is', null)
      .order('start_date', { ascending: false }),
    supabase.from('reviews').select('trek_id, trek_log_id').eq('user_id', user.id).eq('operator_id', operator.id),
  ]);
  const reviewedLogs = new Set((existing.data ?? []).map((r) => r.trek_log_id));
  const reviewable = (logs.data ?? [])
    .filter((log) => !reviewedLogs.has(log.id))
    .map((log) => {
      const withOperator = log.operator_id === operator.id;
      return {
        id: log.id,
        label: `${log.treks?.name ?? ''}, ${formatDateRange(log.start_date, log.end_date)}${withOperator ? ` (${t('reviewForm.withOperator')})` : ''}`,
        counts: withOperator && log.verification_status === 'verified',
        withOperator,
      };
    })
    .sort((a, b) => Number(b.withOperator) - Number(a.withOperator));

  return (
    <>
      <Breadcrumbs
        items={[
          { label: t('nav.operators'), href: '/operators' },
          { label: operator.name, href: `/operators/${operator.slug}` },
          { label: t('operatorsPage.writeReview') },
        ]}
      />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{t('reviewForm.title', { operator: operator.name })}</h1>
        <p className="text-muted-foreground">{t('reviewForm.intro', { operator: operator.name })}</p>
      </div>
      {reviewable.length === 0 ? (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm">{t('reviewForm.noLogs', { operator: operator.name })}</p>
          <Button asChild>
            <Link href="/account/logbook">{t('reviewForm.goToLogbook')}</Link>
          </Button>
        </div>
      ) : (
        <ReviewForm operatorId={operator.id} logs={reviewable.map(({ id, label, counts }) => ({ id, label, counts }))} />
      )}
    </>
  );
}
