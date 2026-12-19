import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BookingStatusBadge } from '@/components/booking/booking-status';
import { CompletionForm } from '@/components/operator-dashboard/completion-form';
import { OperatorFrame, OperatorShell, type ManagedOperator } from '@/components/operator-dashboard/operator-frame';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { isHoldActive } from '@/lib/booking/pricing';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { commissionMinor, formatMoney } from '@/lib/money';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('operatorBookings.title'), robots: { index: false } };

export default function OperatorBookingsPage({ params }: PageProps<'/operator/[operatorId]/bookings'>) {
  return (
    <OperatorShell>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <OperatorFrame params={params} section="bookings">
          {(operator) => <Bookings operator={operator} />}
        </OperatorFrame>
      </Suspense>
    </OperatorShell>
  );
}

async function Bookings({ operator }: { operator: ManagedOperator }) {
  const supabase = await createClient();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const { data } = await supabase
    .from('bookings')
    .select(
      `id, payment_status, completion_status, trekkers_count, trekker_details, amount_minor, payable_now_minor, currency,
       commission_bps, contact_name, contact_email, contact_phone, emergency_name, emergency_phone, hold_expires_at,
       batches!inner(id, operator_id, start_date, end_date, treks(name))`,
    )
    .eq('batches.operator_id', operator.id)
    .in('payment_status', ['paid', 'pending'])
    .order('created_at', { ascending: false })
    .limit(500);
  const rows = data ?? [];
  const paid = rows.filter((b) => b.payment_status === 'paid');
  const holds = rows.filter((b) => b.payment_status === 'pending' && isHoldActive(b.hold_expires_at, now));
  const heldSeats = holds.reduce((sum, b) => sum + b.trekkers_count, 0);
  const started = paid.filter((b) => b.batches.start_date <= today).sort((a, b) => b.batches.start_date.localeCompare(a.batches.start_date));
  const upcoming = paid.filter((b) => b.batches.start_date > today).sort((a, b) => a.batches.start_date.localeCompare(b.batches.start_date));

  const list = (items: typeof paid, canMark: boolean) => (
    <ul className="divide-y">
      {items.map((booking) => {
        const reference = booking.id.slice(0, 8).toUpperCase();
        const trekkers = Array.isArray(booking.trekker_details)
          ? booking.trekker_details.flatMap((d) =>
              d && typeof d === 'object' && 'name' in d ? [`${String(d.name)}${'age' in d ? ` (${String(d.age)})` : ''}`] : [],
            )
          : [];
        return (
          <li key={booking.id} className="space-y-2 py-4 first:pt-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">
                  {booking.batches.treks?.name} · {formatDateRange(booking.batches.start_date, booking.batches.end_date)}
                </p>
                <p className="font-mono text-xs text-muted-foreground">{reference}</p>
              </div>
              <BookingStatusBadge payment={booking.payment_status} completion={booking.completion_status} />
            </div>
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div>
                <dt className="inline text-muted-foreground">{t('bookings.trekkers')}: </dt>
                <dd className="inline">{trekkers.join(', ')}</dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">{t('bookings.contact')}: </dt>
                <dd className="inline">{[booking.contact_name, booking.contact_phone, booking.contact_email].filter(Boolean).join(' · ')}</dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">{t('bookings.emergency')}: </dt>
                <dd className="inline">{[booking.emergency_name, booking.emergency_phone].filter(Boolean).join(' · ')}</dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">{t('operatorBookings.payment')}: </dt>
                <dd className="inline">
                  {formatMoney(booking.payable_now_minor, booking.currency)} / {formatMoney(booking.amount_minor, booking.currency)} ·{' '}
                  {t('operatorBookings.commission', { percent: booking.commission_bps / 100 })}{' '}
                  {formatMoney(commissionMinor(booking.amount_minor, booking.commission_bps), booking.currency)}
                </dd>
              </div>
            </dl>
            {canMark && booking.completion_status === 'pending' ? (
              <CompletionForm operatorId={operator.id} bookingId={booking.id} reference={reference} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">{t('operatorBookings.intro')}</p>
      {heldSeats > 0 ? <p className="text-sm">{t('operatorBookings.pendingHolds', { count: heldSeats })}</p> : null}
      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operatorBookings.past')}</h2>
        </CardHeader>
        <CardContent>{started.length ? list(started, true) : <p className="text-sm text-muted-foreground">{t('operatorBookings.empty')}</p>}</CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operatorBookings.upcoming')}</h2>
          <CardDescription>{t('operatorBookings.notYet')}</CardDescription>
        </CardHeader>
        <CardContent>{upcoming.length ? list(upcoming, false) : <p className="text-sm text-muted-foreground">{t('operatorBookings.empty')}</p>}</CardContent>
      </Card>
    </div>
  );
}
