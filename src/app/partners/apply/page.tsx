import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { PartnerApplicationForm } from '@/components/partners/partner-application-form';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { getRegions } from '@/lib/data/treks';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('partnerApply.title'), robots: { index: false } };

export default function PartnerApplyPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <Breadcrumbs items={[{ label: t('listWithUs.title'), href: '/list-with-us' }, { label: t('partnerApply.title') }]} />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{t('partnerApply.title')}</h1>
        <p className="text-muted-foreground">{t('partnerApply.intro')}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <Apply />
      </Suspense>
    </div>
  );
}

async function Apply() {
  const user = await requireUser('/partners/apply');
  const supabase = await createClient();
  const [{ data: applications }, regions] = await Promise.all([
    supabase.from('gear_partner_applications').select('id, name, status, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
    getRegions(),
  ]);
  const hasPending = (applications ?? []).some((a) => a.status === 'pending');

  return (
    <div className="space-y-6">
      {(applications ?? []).length > 0 ? (
        <Card>
          <CardHeader>
            <h2 className="font-semibold">{t('partnerApply.yourApplications')}</h2>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {(applications ?? []).map((app) => (
                <li key={app.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <span className="font-medium">{app.name}</span>{' '}
                    <span className="text-muted-foreground">{t('partnerApply.appliedOn', { date: formatDate(app.created_at) })}</span>
                  </span>
                  <Badge variant={app.status === 'approved' ? 'success' : app.status === 'rejected' ? 'secondary' : 'outline'}>
                    {t(`partnerApply.status.${app.status as 'pending' | 'approved' | 'rejected'}`)}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
      {hasPending ? (
        <Alert role="status">
          <AlertDescription>{t('partnerApply.pendingNote')}</AlertDescription>
        </Alert>
      ) : (
        <PartnerApplicationForm regions={regions.map((r) => ({ id: r.id, name: r.name }))} defaultEmail={user.email ?? ''} />
      )}
    </div>
  );
}
