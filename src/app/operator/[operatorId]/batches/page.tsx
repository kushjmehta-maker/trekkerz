import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BatchEditor, BatchForm } from '@/components/operator-dashboard/batch-form';
import { OperatorFrame, OperatorShell, type ManagedOperator } from '@/components/operator-dashboard/operator-frame';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getTrekSummaries } from '@/lib/data/treks';
import { formatDate, formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney, fromMinor } from '@/lib/money';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('operator.nav.batches'), robots: { index: false } };

export default function BatchesPage({ params }: PageProps<'/operator/[operatorId]/batches'>) {
  return (
    <OperatorShell>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <OperatorFrame params={params} section="batches">
          {(operator) => <Batches operator={operator} />}
        </OperatorFrame>
      </Suspense>
    </OperatorShell>
  );
}

const STATUS_VARIANT = { open: 'success', full: 'warning', closed: 'secondary', cancelled: 'outline' } as const;

async function Batches({ operator }: { operator: ManagedOperator }) {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const [batches, treks, method] = await Promise.all([
    supabase
      .from('batches')
      .select('id, start_date, end_date, price_minor, currency, seats_total, seats_left, status, booking_url, treks(name, slug)')
      .eq('operator_id', operator.id)
      .order('start_date', { ascending: true })
      .limit(300),
    getTrekSummaries(),
    supabase.from('operators').select('booking_method').eq('id', operator.id).single(),
  ]);
  const showBookingUrl = method.data?.booking_method === 'website';
  const rows = batches.data ?? [];
  const upcoming = rows.filter((b) => b.start_date >= today);
  const past = rows.filter((b) => b.start_date < today).reverse().slice(0, 20);
  const trekOptions = treks
    .map((trek) => ({ id: trek.id, name: trek.name, regionName: trek.regionName, durationDays: trek.durationDays }))
    .sort((a, b) => a.regionName.localeCompare(b.regionName) || a.name.localeCompare(b.name));

  const list = (items: typeof rows, editable: boolean) => (
    <ul className="divide-y">
      {items.map((batch) => (
        <li key={batch.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0">
          <div className="space-y-1">
            <p className="font-medium">{batch.treks?.name}</p>
            <p className="text-sm text-muted-foreground">
              {formatDateRange(batch.start_date, batch.end_date)} · {formatMoney(batch.price_minor, batch.currency)} ·{' '}
              {t('operator.seatsLeft', { left: batch.seats_left, total: batch.seats_total })}
            </p>
            <Badge variant={STATUS_VARIANT[batch.status]}>{t(`operator.batchStatus.${batch.status}`)}</Badge>
          </div>
          {editable ? (
            <BatchEditor
              operatorId={operator.id}
              label={t('operator.editLabel', { trek: batch.treks?.name ?? '', date: formatDate(batch.start_date) })}
              showBookingUrl={showBookingUrl}
              batch={{
                id: batch.id,
                priceRupees: fromMinor(batch.price_minor, batch.currency),
                seatsTotal: batch.seats_total,
                status: batch.status,
                bookingUrl: batch.booking_url,
              }}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operator.upcomingBatches')}</h2>
          <CardDescription>{t('operator.batchesIntro')}</CardDescription>
        </CardHeader>
        <CardContent>
          {upcoming.length ? list(upcoming, true) : <p className="text-sm text-muted-foreground">{t('operator.noBatches')}</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operator.addBatch')}</h2>
        </CardHeader>
        <CardContent>
          <BatchForm operatorId={operator.id} treks={trekOptions} showBookingUrl={showBookingUrl} />
        </CardContent>
      </Card>
      {past.length ? (
        <Card>
          <CardHeader>
            <h2 className="font-semibold">{t('operator.pastBatches')}</h2>
          </CardHeader>
          <CardContent>{list(past, false)}</CardContent>
        </Card>
      ) : null}
    </div>
  );
}
