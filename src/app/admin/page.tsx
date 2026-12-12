import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { Skeleton } from '@/components/ui/skeleton';
import { t, type MessageKey } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('admin.title'), robots: { index: false } };

export default function AdminPage() {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('admin.title')}</h1>
      <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
        <AdminFrame area="staff" path="/admin">
          <Queues />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

async function Queues() {
  // Counts come straight from RLS-protected tables: only staff can see other users' rows.
  const supabase = await createClient();
  const count = { count: 'exact', head: true } as const;
  const [logs, certs, revisions, drafts, reports] = await Promise.all([
    supabase.from('trek_logs').select('id', count).eq('verification_status', 'pending'),
    supabase.from('certifications').select('id', count).eq('verification_status', 'pending'),
    supabase.from('trek_revisions').select('id', count).eq('status', 'pending'),
    supabase.from('treks').select('id', count).eq('status', 'draft'),
    supabase.from('reports').select('id', count).eq('status', 'open'),
  ]);

  const rows: Array<[MessageKey, number | null, string]> = [
    ['admin.pendingRevisions', (revisions.count ?? 0) + (drafts.count ?? 0), '/admin/revisions'],
    ['admin.pendingLogs', logs.count, '/admin/logs'],
    ['admin.pendingCerts', certs.count, '/admin/certifications'],
    ['admin.openReports', reports.count, '/admin/reports'],
  ];

  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {rows.map(([label, value, href]) => (
        <div key={label} className="relative rounded-xl border bg-card p-4 hover:shadow-md">
          <dt className="text-sm text-muted-foreground">
            <Link href={href} className="after:absolute after:inset-0">
              {t(label)}
            </Link>
          </dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{value ?? '–'}</dd>
        </div>
      ))}
    </dl>
  );
}
