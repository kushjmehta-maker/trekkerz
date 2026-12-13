import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { updateOperatorAdmin } from '@/app/admin/manage-actions';
import { AdminFrame, AdminShell } from '@/components/admin/admin-frame';
import { ManageForm } from '@/components/admin/manage-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { hasRole } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { formatDate, formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('admin.operators.title'), robots: { index: false } };

export default function AdminOperatorsPage() {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('admin.operators.title')}</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <AdminFrame area="staff" path="/admin/operators">
          <Operators />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

async function Operators() {
  const user = await getCurrentUser();
  const isAdmin = Boolean(user && hasRole(user.roles, 'admin'));
  const supabase = await createClient();
  const [operators, attention] = await Promise.all([
    supabase
      .from('operators')
      .select('id, slug, name, website, licence_info, contact_email, verified, listed, sponsored, commission_bps, created_at')
      .order('listed')
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('bookings')
      .select('id, amount_minor, payable_now_minor, currency, contact_email, provider, provider_payment_id, batches(start_date, end_date, treks(name), operators(name))')
      .eq('needs_attention', true)
      .order('created_at', { ascending: false }),
  ]);

  const checkbox = (name: string, label: string, checked: boolean) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} value="on" defaultChecked={checked} className="size-4 accent-primary" />
      {label}
    </label>
  );

  return (
    <div className="space-y-8">
      <p className="text-sm text-muted-foreground">{t('admin.operators.intro')}</p>

      {(attention.data ?? []).length > 0 ? (
        <section id="attention" aria-labelledby="attention-title" className="space-y-3">
          <h2 id="attention-title" className="text-lg font-semibold">
            {t('admin.needsAttention')}
          </h2>
          <ul className="space-y-2">
            {(attention.data ?? []).map((b) => (
              <li key={b.id} className="rounded-lg border p-3 text-sm">
                <p className="font-medium">
                  {b.batches?.treks?.name} · {b.batches?.operators?.name} ·{' '}
                  {b.batches ? formatDateRange(b.batches.start_date, b.batches.end_date) : null}
                </p>
                <p className="text-muted-foreground">
                  {formatMoney(b.payable_now_minor, b.currency)} · {b.contact_email} · {b.provider} {b.provider_payment_id}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ul className="space-y-4">
        {(operators.data ?? []).map((op) => (
          <li key={op.id} className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">{op.name}</h2>
              {op.listed ? null : <Badge variant="warning">{t('admin.operators.awaiting')}</Badge>}
              {op.verified ? <Badge variant="success">{t('admin.operators.verified')}</Badge> : null}
              <span className="ml-auto text-xs text-muted-foreground">{formatDate(op.created_at)}</span>
            </div>
            <dl className="grid gap-1 text-sm sm:grid-cols-2">
              <div>
                <dt className="inline text-muted-foreground">{t('admin.operators.contact')}: </dt>
                <dd className="inline">{op.contact_email ?? '–'}</dd>
              </div>
              <div>
                <dt className="inline text-muted-foreground">{t('admin.operators.website')}: </dt>
                <dd className="inline break-all">{op.website ?? '–'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="inline text-muted-foreground">{t('admin.operators.licence')}: </dt>
                <dd className="inline">{op.licence_info ?? t('admin.operators.noLicence')}</dd>
              </div>
            </dl>
            <ManageForm action={updateOperatorAdmin}>
              <input type="hidden" name="operatorId" value={op.id} />
              <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                {checkbox('listed', t('admin.operators.listed'), op.listed)}
                {checkbox('verified', t('admin.operators.verified'), op.verified)}
                {checkbox('sponsored', t('admin.operators.sponsored'), op.sponsored)}
                {isAdmin ? (
                  <div className="space-y-1">
                    <Label htmlFor={`commission-${op.id}`}>{t('admin.operators.commission')}</Label>
                    <Input
                      id={`commission-${op.id}`}
                      name="commissionPercent"
                      inputMode="decimal"
                      defaultValue={String(op.commission_bps / 100)}
                      className="w-24"
                      aria-describedby={`commission-${op.id}-hint`}
                    />
                    <p id={`commission-${op.id}-hint`} className="sr-only">
                      {t('admin.operators.commissionHint')}
                    </p>
                  </div>
                ) : (
                  <input type="hidden" name="commissionPercent" value="" />
                )}
                <Button type="submit" size="sm">
                  {t('admin.operators.save')}
                </Button>
                <Link href={`/operator/${op.id}`} className="text-sm text-primary underline-offset-4 hover:underline">
                  {t('admin.operators.dashboard')}
                </Link>
              </div>
              <p className="text-xs text-muted-foreground">{t('admin.operators.sponsoredNote')}</p>
            </ManageForm>
          </li>
        ))}
      </ul>
    </div>
  );
}
