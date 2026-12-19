import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { SampleBanner } from '@/components/common/sample-banner';
import { BookingForm } from '@/components/booking/booking-form';
import { OperatorStatusBadges } from '@/components/operators/operator-parts';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { onlineBookingEnabled, paymentSetup } from '@/lib/payments/config';
import { createPublicClient } from '@/lib/supabase/public';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('booking.metaTitle'), robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default function BookPage({ params }: PageProps<'/book/[batchId]'>) {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
      <Suspense fallback={<Skeleton className="h-[40rem] w-full rounded-card" />}>
        <BookContent params={params} />
      </Suspense>
    </div>
  );
}

async function BookContent({ params }: { params: PageProps<'/book/[batchId]'>['params'] }) {
  const { batchId } = await params;
  if (!UUID.test(batchId)) notFound();
  // Only operators that chose Trekkerz bookings are booked here, and only while payments are on.
  // Other booking links lead to the operator's how-to-book section (its website or contact details).
  const { data: route } = await createPublicClient().from('batches').select('operators(slug, booking_method)').eq('id', batchId).maybeSingle();
  if (!onlineBookingEnabled() || route?.operators?.booking_method !== 'trekkerz') {
    redirect(route?.operators ? `/operators/${route.operators.slug}#contact` : '/operators');
  }
  const user = await requireUser(`/book/${batchId}`);
  const supabase = await createClient();
  const { data: batch } = await supabase
    .from('batches')
    .select(
      `id, start_date, end_date, price_minor, currency, seats_left, status,
       treks(name, slug, status, is_sample),
       operators(name, slug, verified, listed, sponsored, operator_safety(cancellation_policy))`,
    )
    .eq('id', batchId)
    .maybeSingle();
  if (!batch?.treks || !batch.operators || batch.treks.status !== 'published' || !batch.operators.listed) notFound();

  const trek = batch.treks;
  const operator = batch.operators;
  const today = new Date().toISOString().slice(0, 10);
  const open = batch.status === 'open' && batch.seats_left > 0 && batch.start_date > today;
  const blocker = !operator.verified
    ? t('booking.notVerified')
    : !open
      ? t('booking.closed')
      : paymentSetup().provider === 'none'
        ? t('booking.paymentsOff')
        : null;

  return (
    <>
      <Breadcrumbs
        items={[
          { label: trek.name, href: `/treks/${trek.slug}` },
          { label: t('nav.operators'), href: `/treks/${trek.slug}/operators` },
          { label: t('booking.metaTitle') },
        ]}
      />
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">{t('booking.title', { trek: trek.name })}</h1>
        <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <Link href={`/operators/${operator.slug}`} className="underline-offset-4 hover:underline">
            {t('booking.with', { operator: operator.name })}
          </Link>
          <OperatorStatusBadges verified={operator.verified} sponsored={operator.sponsored} />
        </p>
      </div>
      {trek.is_sample ? <SampleBanner /> : null}

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('booking.summaryTitle')}</h2>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">{t('booking.dates')}</dt>
              <dd className="font-medium">{formatDateRange(batch.start_date, batch.end_date)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('booking.pricePerPerson')}</dt>
              <dd className="font-medium">{formatMoney(batch.price_minor, batch.currency)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('booking.seatsLeft')}</dt>
              <dd className="font-medium">{batch.seats_left}</dd>
            </div>
            <div className="sm:col-span-3">
              <dt className="text-muted-foreground">{t('booking.cancellation')}</dt>
              <dd>{operator.operator_safety?.cancellation_policy ?? t('booking.cancellationUnknown')}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {blocker ? (
        <Alert>
          <AlertDescription>{blocker}</AlertDescription>
        </Alert>
      ) : (
        <BookingForm
          batchId={batch.id}
          priceMinor={batch.price_minor}
          currency={batch.currency}
          seatsLeft={batch.seats_left}
          defaultName={user.profile.display_name}
        />
      )}
    </>
  );
}
