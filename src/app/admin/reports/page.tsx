import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { closeReport } from '@/app/admin/manage-actions';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { ManageForm } from '@/components/admin/manage-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('admin.reports.title'), robots: { index: false } };

export default function ReportsPage() {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('admin.reports.title')}</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <AdminFrame area="staff" path="/admin/reports">
          <Reports />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

type Target = { preview: string; href: string } | null;
const REMOVABLE = new Set(['question', 'answer', 'condition_report', 'review']);

async function Reports() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('reports')
    .select('id, entity_type, entity_id, reason, created_at, reporter:profiles!reports_reporter_id_fkey(display_name, handle)')
    .eq('status', 'open')
    .order('created_at')
    .limit(100);
  const reports = data ?? [];
  if (reports.length === 0) return <p className="text-muted-foreground">{t('admin.reports.empty')}</p>;

  const ids = (type: string) => reports.filter((r) => r.entity_type === type).map((r) => r.entity_id);
  const [treks, reviews, questions, answers, conditions, operators, profiles] = await Promise.all([
    supabase.from('treks').select('id, slug, name').in('id', ids('trek')),
    supabase.from('reviews').select('id, body, operators(slug)').in('id', ids('review')),
    supabase.from('questions').select('id, body, treks(slug)').in('id', ids('question')),
    supabase.from('answers').select('id, body, questions(treks(slug))').in('id', ids('answer')),
    supabase.from('condition_reports').select('id, note, trail_status, treks(slug)').in('id', ids('condition_report')),
    supabase.from('operators').select('id, slug, name').in('id', ids('operator')),
    supabase.from('profiles').select('user_id, handle, display_name').in('user_id', ids('profile')),
  ]);
  const targets = new Map<string, Target>();
  for (const r of treks.data ?? []) targets.set(r.id, { preview: r.name, href: `/treks/${r.slug}` });
  for (const r of reviews.data ?? []) targets.set(r.id, { preview: r.body ?? '', href: `/operators/${r.operators?.slug}#reviews` });
  for (const r of questions.data ?? []) targets.set(r.id, { preview: r.body, href: `/treks/${r.treks?.slug}#questions` });
  for (const r of answers.data ?? []) targets.set(r.id, { preview: r.body, href: `/treks/${r.questions?.treks?.slug}#questions` });
  for (const r of conditions.data ?? [])
    targets.set(r.id, { preview: r.note ?? r.trail_status ?? '', href: `/treks/${r.treks?.slug}#conditions` });
  for (const r of operators.data ?? []) targets.set(r.id, { preview: r.name, href: `/operators/${r.slug}` });
  for (const r of profiles.data ?? []) targets.set(r.user_id, { preview: `${r.display_name} (@${r.handle})`, href: `/u/${r.handle}` });

  return (
    <ul className="space-y-4">
      {reports.map((report) => {
        const target = targets.get(report.entity_id) ?? null;
        return (
          <li key={report.id} className="space-y-3 rounded-card border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="outline">{t(`admin.reports.entity.${report.entity_type}` as MessageKey)}</Badge>
              <span className="text-xs text-muted-foreground">
                {t('admin.reports.reportedBy', { name: report.reporter?.display_name ?? t('admin.reports.anonymous') })} ·{' '}
                {formatDate(report.created_at)}
              </span>
            </div>
            <p className="text-sm font-medium whitespace-pre-line">{report.reason}</p>
            {target ? (
              <blockquote className="border-l-2 pl-3 text-sm text-muted-foreground">
                <p className="line-clamp-3">{target.preview}</p>
                <Link href={target.href} className="text-primary underline-offset-4 hover:underline">
                  {t('admin.reports.view')}
                </Link>
              </blockquote>
            ) : (
              <p className="text-sm text-muted-foreground">{t('admin.reports.removed')}</p>
            )}
            <ManageForm action={closeReport}>
              <input type="hidden" name="id" value={report.id} />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" name="decision" value="resolve" size="sm">
                  {t('admin.reports.resolve')}
                </Button>
                <Button type="submit" name="decision" value="dismiss" size="sm" variant="outline">
                  {t('admin.reports.dismiss')}
                </Button>
                {target && REMOVABLE.has(report.entity_type) ? (
                  <Button
                    type="submit"
                    name="decision"
                    value="remove"
                    size="sm"
                    variant="destructive"
                    data-confirm={t('admin.reports.removeConfirm')}
                  >
                    {t('admin.reports.remove')}
                  </Button>
                ) : null}
              </div>
            </ManageForm>
          </li>
        );
      })}
    </ul>
  );
}
