import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ExternalLink } from 'lucide-react';
import { saveOperatorChecks, updateOperatorAdmin } from '@/app/admin/manage-actions';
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
import { missingChecks, OPERATOR_CHECKS, REQUIRED_OPERATOR_CHECKS, type DocumentKind, type OperatorCheck } from '@/lib/onboarding/rules';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('admin.operators.title'), robots: { index: false } };

export default function AdminOperatorsPage() {
  return (
    <AdminShell>
      <h1 className="text-2xl font-semibold">{t('admin.operators.title')}</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <AdminFrame area="staff" path="/admin/operators">
          <Operators />
        </AdminFrame>
      </Suspense>
    </AdminShell>
  );
}

/** Awaiting approval first, then companies that asked to be verified, then everyone else. */
function priority(op: { listed: boolean; verified: boolean; verification_requested_at: string | null }) {
  if (!op.listed) return 0;
  if (!op.verified && op.verification_requested_at) return 1;
  return 2;
}

async function Operators() {
  const user = await getCurrentUser();
  const isAdmin = Boolean(user && hasRole(user.roles, 'admin'));
  const supabase = await createClient();
  const [operators, attention, documents, checks, clicks, departureLinks] = await Promise.all([
    supabase
      .from('operators')
      .select(
        'id, slug, name, website, licence_info, contact_email, legal_name, business_address, contact_phone, terms_accepted_at, terms_version, booking_method, booking_url, verified, verified_at, verification_requested_at, listed, sponsored, commission_bps, created_at',
      )
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('bookings')
      .select('id, amount_minor, payable_now_minor, currency, contact_email, provider, provider_payment_id, batches(start_date, end_date, treks(name), operators(name))')
      .eq('needs_attention', true)
      .order('created_at', { ascending: false }),
    supabase.from('operator_documents').select('id, operator_id, kind, file_name, file_path, created_at').order('created_at', { ascending: false }),
    supabase.from('operator_verification_checks').select('operator_id, check_key, note, checked_by, checked_at'),
    supabase.rpc('operator_click_totals', { p_days: 30 }),
    supabase
      .from('batches')
      .select('id, operator_id, booking_url, start_date, treks(name)')
      .not('booking_url', 'is', null)
      .gte('start_date', new Date().toISOString().slice(0, 10))
      .order('start_date'),
  ]);
  const clicksByOperator = new Map((clicks.data ?? []).map((c) => [c.operator_id, Number(c.clicks)]));

  const docs = documents.data ?? [];
  const { data: signed } = docs.length
    ? await supabase.storage.from('operator-documents').createSignedUrls(docs.map((d) => d.file_path), 600)
    : { data: [] };
  const urls = new Map((signed ?? []).flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [])));
  const checkerIds = [...new Set((checks.data ?? []).flatMap((c) => (c.checked_by ? [c.checked_by] : [])))];
  const { data: checkers } = checkerIds.length
    ? await supabase.from('profiles').select('user_id, display_name').in('user_id', checkerIds)
    : { data: [] };
  const checkerName = new Map((checkers ?? []).map((p) => [p.user_id, p.display_name]));
  const list = [...(operators.data ?? [])].sort((a, b) => priority(a) - priority(b));

  const checkbox = (name: string, label: string, checked: boolean, disabled = false) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} value="on" defaultChecked={checked} disabled={disabled} className="size-4 accent-primary disabled:opacity-50" />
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
        {list.map((op) => {
          const opDocs = docs.filter((d) => d.operator_id === op.id);
          const opChecks = new Map((checks.data ?? []).filter((c) => c.operator_id === op.id).map((c) => [c.check_key as OperatorCheck, c]));
          const canVerify = op.verified || missingChecks([...opChecks.keys()]).length === 0;
          return (
            <li key={op.id} id={`op-${op.id}`} className="space-y-4 rounded-card border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{op.name}</h2>
                {op.listed ? null : <Badge variant="warning">{t('admin.operators.awaiting')}</Badge>}
                {op.verified ? (
                  <Badge variant="success">
                    {op.verified_at ? t('admin.operators.verifiedOn', { date: formatDate(op.verified_at) }) : t('admin.operators.verified')}
                  </Badge>
                ) : op.verification_requested_at ? (
                  <Badge variant="outline">{t('admin.operators.requestedOn', { date: formatDate(op.verification_requested_at) })}</Badge>
                ) : null}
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
                <div className="sm:col-span-2">
                  <dt className="inline text-muted-foreground">{t('admin.operators.business')}: </dt>
                  <dd className="inline">
                    {[op.legal_name, op.business_address, op.contact_phone].filter(Boolean).join(' · ') || t('admin.operators.noBusiness')}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">{t('admin.operators.terms')}: </dt>
                  <dd className="inline">
                    {op.terms_accepted_at
                      ? t('admin.operators.termsAccepted', { date: formatDate(op.terms_accepted_at), version: op.terms_version ?? '–' })
                      : t('admin.operators.termsMissing')}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">{t('admin.operators.booking')}: </dt>
                  <dd className="inline break-all">
                    {t(`bookingMethod.options.${op.booking_method}.label`)}
                    {op.booking_method === 'website' && op.booking_url ? (
                      <>
                        {' · '}
                        <a href={op.booking_url} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline underline-offset-4">
                          {op.booking_url}
                        </a>
                        {' · '}
                        {t('admin.operators.clicks', { count: clicksByOperator.get(op.id) ?? 0 })}
                      </>
                    ) : null}
                  </dd>
                </div>
                {(departureLinks.data ?? []).some((b) => b.operator_id === op.id) ? (
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">{t('admin.operators.departureLinks')}:</dt>
                    <dd>
                      <ul className="space-y-0.5">
                        {(departureLinks.data ?? [])
                          .filter((b) => b.operator_id === op.id)
                          .map((b) => (
                            <li key={b.id} className="break-all">
                              {b.treks?.name}, {formatDate(b.start_date)}:{' '}
                              <a href={b.booking_url ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline underline-offset-4">
                                {b.booking_url}
                              </a>
                            </li>
                          ))}
                      </ul>
                    </dd>
                  </div>
                ) : null}
              </dl>

              <section aria-labelledby={`docs-${op.id}`} className="space-y-2">
                <h3 id={`docs-${op.id}`} className="text-sm font-semibold">
                  {t('admin.operators.documentsTitle')}
                </h3>
                {opDocs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('admin.operators.noDocuments')}</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {opDocs.map((doc) => {
                      const url = urls.get(doc.file_path);
                      return (
                        <li key={doc.id} className="flex flex-wrap items-center gap-x-2">
                          <span className="font-medium">{t(`operatorDocs.kinds.${doc.kind as DocumentKind}`)}</span>
                          <span className="text-muted-foreground">
                            {doc.file_name}, {t('admin.operators.uploadedOn', { date: formatDate(doc.created_at) })}
                          </span>
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={t('admin.operators.viewLabel', { name: doc.file_name })}
                              className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                            >
                              {t('admin.operators.view')}
                              <ExternalLink className="size-3" aria-hidden="true" />
                            </a>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section aria-labelledby={`checks-${op.id}`} className="space-y-2">
                <h3 id={`checks-${op.id}`} className="text-sm font-semibold">
                  {t('admin.operators.checksTitle')}
                </h3>
                <p className="text-xs text-muted-foreground">{t('admin.operators.checksIntro')}</p>
                <ManageForm action={saveOperatorChecks} className="space-y-3">
                  <input type="hidden" name="operatorId" value={op.id} />
                  {OPERATOR_CHECKS.map((key) => {
                    const done = opChecks.get(key);
                    const required = REQUIRED_OPERATOR_CHECKS.includes(key);
                    return (
                      <div key={key} className="space-y-1 rounded-lg border p-3">
                        <label className="flex items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            name={`check_${key}`}
                            value="on"
                            defaultChecked={Boolean(done)}
                            className="mt-0.5 size-4 shrink-0 accent-primary"
                          />
                          <span>
                            {t(`admin.operators.checks.${key}`)}
                            {required ? (
                              <Badge variant="secondary" className="ml-2">
                                {t('admin.operators.required')}
                              </Badge>
                            ) : null}
                          </span>
                        </label>
                        <Input
                          name={`note_${key}`}
                          defaultValue={done?.note ?? ''}
                          maxLength={500}
                          placeholder={t('admin.operators.note')}
                          aria-label={t('admin.operators.noteLabel', { check: t(`admin.operators.checks.${key}`) })}
                          className="h-8 text-sm"
                        />
                        {done ? (
                          <p className="text-xs text-muted-foreground">
                            {t('admin.operators.checkedBy', {
                              name: (done.checked_by && checkerName.get(done.checked_by)) || '–',
                              date: formatDate(done.checked_at),
                            })}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                  <Button type="submit" size="sm" variant="outline">
                    {t('admin.operators.saveChecks')}
                  </Button>
                </ManageForm>
              </section>

              <ManageForm action={updateOperatorAdmin}>
                <input type="hidden" name="operatorId" value={op.id} />
                <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                  {checkbox('listed', t('admin.operators.listed'), op.listed)}
                  {checkbox('verified', t('admin.operators.verified'), op.verified, !canVerify)}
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
                {canVerify ? null : <p className="text-xs text-muted-foreground">{t('admin.operators.verifyNeedsChecks')}</p>}
                <p className="text-xs text-muted-foreground">{t('admin.operators.sponsoredNote')}</p>
              </ManageForm>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
