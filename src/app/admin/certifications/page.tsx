import type { Metadata } from 'next';
import { Suspense } from 'react';
import { verifyCertificationAction } from '@/app/admin/actions';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { DecisionForm } from '@/components/admin/decision-form';
import { EvidenceLink } from '@/components/admin/evidence-link';
import { TierBadge } from '@/components/common/tier-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { signEvidenceUrls } from '@/lib/data/evidence';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('review.certsTitle'), robots: { index: false } };

export default function CertificationsPage() {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('review.certsTitle')}</h1>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-card" />}>
        <AdminFrame area="staff" path="/admin/certifications">
          <Certifications />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

async function Certifications() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('certifications')
    .select('id, type, issuer, year, file_path, created_at, owner:profiles!certifications_user_id_fkey(display_name, handle, tier)')
    .eq('verification_status', 'pending')
    .order('created_at')
    .limit(100);
  const certs = data ?? [];
  if (certs.length === 0) return <p className="text-muted-foreground">{t('review.certsEmpty')}</p>;
  const urls = await signEvidenceUrls(supabase, certs.map((c) => c.file_path));

  return (
    <ul className="space-y-3">
      {certs.map((cert) => (
        <li key={cert.id} className="space-y-3 rounded-card border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="font-medium">
                {t('review.issuedBy', { type: t(`logbook.certTypes.${cert.type}`), issuer: cert.issuer, year: cert.year ?? '—' })}
              </p>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                {cert.owner?.display_name} <span className="text-muted-foreground">@{cert.owner?.handle}</span>
                {cert.owner ? <TierBadge tier={cert.owner.tier} /> : null}
              </p>
            </div>
            <EvidenceLink url={cert.file_path ? urls.get(cert.file_path) : null} />
          </div>
          <DecisionForm
            compact
            action={verifyCertificationAction}
            hidden={{ id: cert.id }}
            approveLabel={t('review.verify')}
            rejectLabel={t('review.reject')}
          />
        </li>
      ))}
    </ul>
  );
}
