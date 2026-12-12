import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccessDenied } from '@/components/common/access-denied';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { canAccessArea } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { t, type MessageKey } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: t('admin.title'),
  robots: { index: false },
};

export default function AdminPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
        <AdminContent />
      </Suspense>
    </div>
  );
}

async function AdminContent() {
  const user = await requireUser('/admin');
  if (!canAccessArea(user.roles, 'admin')) {
    return <AccessDenied roleLabel={t('roles.moderator')} />;
  }

  // Counts come straight from RLS-protected tables: only staff can see other users' rows.
  const supabase = await createClient();
  const count = { count: 'exact', head: true } as const;
  const [logs, certs, revisions, reports] = await Promise.all([
    supabase.from('trek_logs').select('id', count).eq('verification_status', 'pending'),
    supabase.from('certifications').select('id', count).eq('verification_status', 'pending'),
    supabase.from('trek_revisions').select('id', count).eq('status', 'pending'),
    supabase.from('reports').select('id', count).eq('status', 'open'),
  ]);

  const rows: Array<[MessageKey, number | null]> = [
    ['admin.pendingLogs', logs.count],
    ['admin.pendingCerts', certs.count],
    ['admin.pendingRevisions', revisions.count],
    ['admin.openReports', reports.count],
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t('admin.title')}</h1>
      <p className="text-muted-foreground">{t('admin.placeholder')}</p>
      <Card>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="rounded-lg bg-muted p-4">
                <dt className="text-sm text-muted-foreground">{t(label)}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{value ?? '–'}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
