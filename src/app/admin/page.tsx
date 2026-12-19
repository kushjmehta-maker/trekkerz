import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { Skeleton } from '@/components/ui/skeleton';
import { t, type MessageKey } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('admin.title'), robots: { index: false } };

const METRIC_DAYS = 30;

export default function AdminPage() {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('admin.title')}</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <AdminFrame area="staff" path="/admin">
          <Overview />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

interface Metrics {
  days: number;
  signups: { total: number; recent: number };
  bookings: { paid: number; paid_recent: number; completed: number; needs_attention: number };
  money: { currency: string; gmv_minor: number; gmv_recent_minor: number | null; collected_minor: number; commission_minor: number; commission_recent_minor: number | null }[];
  test_bookings: number;
  reviews: { verified: number; total: number };
  logs: { verified: number; total: number };
  operators: { listed: number; verified: number; awaiting: number; verification_requested: number };
  gear_clicks: { total: number; recent: number };
  queues: { revisions: number; drafts: number; logs: number; certifications: number; reports: number; partner_applications: number };
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-card border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      {sub ? <dd className="text-xs text-muted-foreground">{sub}</dd> : null}
    </div>
  );
}

async function Overview() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_metrics', { p_days: METRIC_DAYS });
  if (error || !data) return <p className="text-destructive">{t('community.failed')}</p>;
  const m = data as unknown as Metrics;
  const recent = (value: number | string) => t('admin.metrics.recent', { value, days: m.days });

  const queues: Array<[MessageKey, number, string]> = [
    ['admin.pendingRevisions', m.queues.revisions + m.queues.drafts, '/admin/revisions'],
    ['admin.pendingLogs', m.queues.logs, '/admin/logs'],
    ['admin.pendingCerts', m.queues.certifications, '/admin/certifications'],
    ['admin.openReports', m.queues.reports, '/admin/reports'],
    ['admin.awaitingOperators', m.operators.awaiting, '/admin/operators'],
    ['admin.awaitingVerification', m.operators.verification_requested, '/admin/operators'],
    ['admin.partnerApplications', m.queues.partner_applications, '/admin/partners'],
    ['admin.needsAttention', m.bookings.needs_attention, '/admin/operators#attention'],
  ];

  return (
    <div className="space-y-8">
      <section aria-labelledby="queues-title" className="space-y-3">
        <h2 id="queues-title" className="text-lg font-semibold">
          {t('admin.queuesTitle')}
        </h2>
        <dl className="grid gap-3 sm:grid-cols-3">
          {queues.map(([label, value, href]) => (
            <div key={label} className="relative rounded-card border bg-card p-4 hover:shadow-md">
              <dt className="text-sm text-muted-foreground">
                <Link href={href} className="after:absolute after:inset-0">
                  {t(label)}
                </Link>
              </dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="metrics-title" className="space-y-3">
        <h2 id="metrics-title" className="text-lg font-semibold">
          {t('admin.metricsTitle', { days: m.days })}
        </h2>
        <dl className="grid gap-3 sm:grid-cols-3">
          <Stat label={t('admin.metrics.signups')} value={m.signups.total} sub={recent(m.signups.recent)} />
          <Stat label={t('admin.metrics.paidBookings')} value={m.bookings.paid} sub={recent(m.bookings.paid_recent)} />
          <Stat label={t('admin.metrics.completedBookings')} value={m.bookings.completed} />
          {m.money.map((row) => (
            <Stat
              key={`gmv-${row.currency}`}
              label={t('admin.metrics.gmv', { currency: row.currency })}
              value={formatMoney(Number(row.gmv_minor), row.currency)}
              sub={recent(formatMoney(Number(row.gmv_recent_minor ?? 0), row.currency))}
            />
          ))}
          {m.money.map((row) => (
            <Stat
              key={`commission-${row.currency}`}
              label={t('admin.metrics.commission', { currency: row.currency })}
              value={formatMoney(Number(row.commission_minor), row.currency)}
              sub={recent(formatMoney(Number(row.commission_recent_minor ?? 0), row.currency))}
            />
          ))}
          <Stat label={t('admin.metrics.verifiedReviews')} value={m.reviews.verified} sub={`/ ${m.reviews.total}`} />
          <Stat label={t('admin.metrics.verifiedLogs')} value={m.logs.verified} sub={`/ ${m.logs.total}`} />
          <Stat label={t('admin.metrics.operators')} value={`${m.operators.listed} / ${m.operators.verified}`} />
          <Stat label={t('admin.metrics.gearClicks')} value={m.gear_clicks.total} sub={recent(m.gear_clicks.recent)} />
        </dl>
        {m.test_bookings > 0 ? <p className="text-sm text-muted-foreground">{t('admin.metrics.testBookings', { count: m.test_bookings })}</p> : null}
      </section>
    </div>
  );
}
