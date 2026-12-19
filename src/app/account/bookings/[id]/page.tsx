import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { CircleCheck } from 'lucide-react';
import { cancelBooking } from '@/app/book/actions';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { BookingStatusBadge } from '@/components/booking/booking-status';
import { PayPanel } from '@/components/booking/pay-panel';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { isHoldActive } from '@/lib/booking/pricing';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { paymentSetup } from '@/lib/payments/config';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('bookings.title'), robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default function BookingPage({ params }: PageProps<'/account/bookings/[id]'>) {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-card" />}>
        <BookingDetail params={params} />
      </Suspense>
    </div>
  );
}

async function BookingDetail({ params }: { params: PageProps<'/account/bookings/[id]'>['params'] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const user = await requireUser(`/account/bookings/${id}`);
  const supabase = await createClient();
  const { data: booking } = await supabase
    .from('bookings')
    .select(
      `id, payment_status, completion_status, amount_minor, payable_now_minor, currency, trekkers_count, trekker_details,
       contact_name, contact_email, contact_phone, emergency_name, emergency_phone, hold_expires_at, needs_attention,
       batches(start_date, end_date, treks(name, slug), operators(name, slug, contact_email))`,
    )
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!booking?.batches?.treks || !booking.batches.operators) notFound();

  const { batches: batch } = booking;
  const trek = batch.treks!;
  const operator = batch.operators!;
  const reference = booking.id.slice(0, 8).toUpperCase();
  const money = (minor: number) => formatMoney(minor, booking.currency);
  const paid = booking.payment_status === 'paid';
  const holdActive = booking.payment_status === 'pending' && isHoldActive(booking.hold_expires_at, new Date());
  const provider = paymentSetup().provider;
  const trekkers = Array.isArray(booking.trekker_details)
    ? booking.trekker_details.flatMap((d) =>
        d && typeof d === 'object' && 'name' in d ? [`${String(d.name)}${'age' in d ? ` (${String(d.age)})` : ''}`] : [],
      )
    : [];

  return (
    <>
      <Breadcrumbs
        items={[
          { label: t('account.title'), href: '/account' },
          { label: t('bookings.title'), href: '/account/bookings' },
          { label: reference },
        ]}
      />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{trek.name}</h1>
        <p className="text-muted-foreground">
          {formatDateRange(batch.start_date, batch.end_date)} ·{' '}
          <Link href={`/operators/${operator.slug}`} className="underline-offset-4 hover:underline">
            {operator.name}
          </Link>
        </p>
        <BookingStatusBadge payment={booking.payment_status} completion={booking.completion_status} />
      </div>

      {paid ? (
        <Alert>
          <CircleCheck aria-hidden="true" />
          <AlertTitle>{t('bookings.confirmedTitle')}</AlertTitle>
          <AlertDescription>{t('bookings.confirmedBody')}</AlertDescription>
        </Alert>
      ) : null}
      {booking.needs_attention ? (
        <Alert variant="warning">
          <AlertDescription>{t('bookings.attention')}</AlertDescription>
        </Alert>
      ) : null}

      {holdActive && (provider === 'razorpay' || provider === 'mock') ? (
        <Card>
          <CardHeader>
            <h2 className="font-semibold">
              {t('bookings.dueNow')}: {money(booking.payable_now_minor)}
            </h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <PayPanel
              bookingId={booking.id}
              provider={provider}
              amountMinor={booking.payable_now_minor}
              currency={booking.currency}
              holdExpiresAt={booking.hold_expires_at!}
            />
            <form action={cancelBooking}>
              <input type="hidden" name="bookingId" value={booking.id} />
              <Button type="submit" variant="ghost" size="sm">
                {t('bookings.cancel')}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : booking.payment_status === 'pending' ? (
        <Alert>
          <AlertDescription>{t('bookings.holdExpired')}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">{t('bookings.reference')}</dt>
              <dd className="font-mono">{reference}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('bookings.trekkers')}</dt>
              <dd>{trekkers.join(', ')}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('bookings.contact')}</dt>
              <dd>{[booking.contact_name, booking.contact_phone, booking.contact_email].filter(Boolean).join(' · ')}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('bookings.emergency')}</dt>
              <dd>{[booking.emergency_name, booking.emergency_phone].filter(Boolean).join(' · ')}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">{t('bookings.amounts')}</dt>
              <dd className="grid grid-cols-[1fr_auto] gap-x-4">
                <span>{t('bookings.total')}</span>
                <span className="text-right tabular-nums">{money(booking.amount_minor)}</span>
                <span>{paid ? t('bookings.paid') : t('bookings.dueNow')}</span>
                <span className="text-right tabular-nums">{money(booking.payable_now_minor)}</span>
                {booking.amount_minor > booking.payable_now_minor ? (
                  <>
                    <span>{t('bookings.balance')}</span>
                    <span className="text-right tabular-nums">{money(booking.amount_minor - booking.payable_now_minor)}</span>
                  </>
                ) : null}
              </dd>
            </div>
            {paid && operator.contact_email ? (
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">{t('bookings.operatorContact')}</dt>
                <dd>
                  <a href={`mailto:${operator.contact_email}`} className="text-primary underline-offset-4 hover:underline">
                    {operator.contact_email}
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>

      {paid ? (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>{t('bookings.afterTrek')}</p>
          <p>{t('bookings.refundNote')}</p>
          {booking.completion_status === 'completed' ? (
            <Button asChild>
              <Link href={`/operators/${operator.slug}/review`}>{t('bookings.writeReview')}</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
      <Link href="/account/bookings" className="inline-block text-sm text-primary underline-offset-4 hover:underline">
        {t('bookings.backToList')}
      </Link>
    </>
  );
}
