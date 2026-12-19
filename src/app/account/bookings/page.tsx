import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ChevronRight } from 'lucide-react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { BookingStatusBadge } from '@/components/booking/booking-status';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('bookings.title'), robots: { index: false } };

export default function BookingsPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <Breadcrumbs items={[{ label: t('account.title'), href: '/account' }, { label: t('bookings.title') }]} />
      <h1 className="text-2xl font-semibold">{t('bookings.title')}</h1>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-card" />}>
        <BookingList />
      </Suspense>
    </div>
  );
}

async function BookingList() {
  const user = await requireUser('/account/bookings');
  const supabase = await createClient();
  const { data } = await supabase
    .from('bookings')
    .select('id, payment_status, completion_status, amount_minor, currency, trekkers_count, created_at, batches(start_date, end_date, treks(name), operators(name))')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100);
  const bookings = data ?? [];

  if (bookings.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground">{t('bookings.empty')}</p>
        <Button asChild>
          <Link href="/treks">{t('bookings.findTrek')}</Link>
        </Button>
      </div>
    );
  }
  return (
    <ul className="divide-y rounded-card border">
      {bookings.map((booking) => (
        <li key={booking.id}>
          <Link href={`/account/bookings/${booking.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-muted/50">
            <span className="space-y-1">
              <span className="block font-medium">{booking.batches?.treks?.name}</span>
              <span className="block text-sm text-muted-foreground">
                {booking.batches ? formatDateRange(booking.batches.start_date, booking.batches.end_date) : null} ·{' '}
                {booking.batches?.operators?.name} · {formatMoney(booking.amount_minor, booking.currency)}
              </span>
              <BookingStatusBadge payment={booking.payment_status} completion={booking.completion_status} />
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
