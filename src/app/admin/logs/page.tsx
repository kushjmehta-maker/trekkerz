import type { Metadata } from 'next';
import { Suspense } from 'react';
import { verifyLogAction } from '@/app/admin/actions';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { DecisionForm } from '@/components/admin/decision-form';
import { EvidenceLink } from '@/components/admin/evidence-link';
import { TierBadge } from '@/components/common/tier-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { signEvidenceUrls } from '@/lib/data/evidence';
import { formatAltitude, formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('review.logsTitle'), robots: { index: false } };

export default function LogsPage() {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('review.logsTitle')}</h1>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-card" />}>
        <AdminFrame area="staff" path="/admin/logs">
          <Logs />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

async function Logs() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('trek_logs')
    .select(
      `id, custom_name, start_date, end_date, max_altitude_m, evidence_type, evidence_path, created_at,
       treks(name), operators(name), owner:profiles!trek_logs_user_id_fkey(display_name, handle, tier)`,
    )
    .eq('verification_status', 'pending')
    .order('created_at')
    .limit(100);
  const logs = data ?? [];
  if (logs.length === 0) return <p className="text-muted-foreground">{t('review.logsEmpty')}</p>;
  const urls = await signEvidenceUrls(supabase, logs.map((l) => l.evidence_path));

  return (
    <ul className="space-y-3">
      {logs.map((log) => (
        <li key={log.id} className="space-y-3 rounded-card border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="font-medium">{log.treks?.name ?? log.custom_name}</p>
              <p className="text-sm text-muted-foreground">
                {t('review.dates', { start: formatDate(log.start_date), end: formatDate(log.end_date) })} ·{' '}
                {formatAltitude(log.max_altitude_m)}
              </p>
              {log.operators ? (
                <p className="text-sm">{t('review.claimedOperator', { operator: log.operators.name })}</p>
              ) : null}
              <p className="flex flex-wrap items-center gap-2 text-sm">
                {log.owner?.display_name} <span className="text-muted-foreground">@{log.owner?.handle}</span>
                {log.owner ? <TierBadge tier={log.owner.tier} /> : null}
              </p>
            </div>
            <div className="space-y-1 text-right text-sm">
              <p className="text-muted-foreground">
                {t('review.evidence')}: {log.evidence_type ? t(`logbook.evidenceTypes.${log.evidence_type}`) : '—'}
              </p>
              <EvidenceLink url={log.evidence_path ? urls.get(log.evidence_path) : null} />
            </div>
          </div>
          <DecisionForm
            compact
            action={verifyLogAction}
            hidden={{ id: log.id }}
            approveLabel={t('review.verify')}
            rejectLabel={t('review.reject')}
          />
        </li>
      ))}
    </ul>
  );
}
