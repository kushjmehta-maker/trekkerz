import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CheckCircle2, Circle, ExternalLink, FileText } from 'lucide-react';
import { removeOperatorDocument, requestVerification } from '@/app/operator/actions';
import { DocumentUpload } from '@/components/operator-dashboard/document-upload';
import { OperatorActionForm } from '@/components/operator-dashboard/operator-action-form';
import { OperatorFrame, OperatorShell, type ManagedOperator } from '@/components/operator-dashboard/operator-frame';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { company } from '@/lib/legal/company';
import { missingDocuments, REQUIRED_DOCUMENTS, type DocumentKind } from '@/lib/onboarding/rules';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('operatorDocs.title'), robots: { index: false } };

type SearchParams = PageProps<'/operator/[operatorId]/verification'>['searchParams'];

export default function OperatorVerificationPage({ params, searchParams }: PageProps<'/operator/[operatorId]/verification'>) {
  return (
    <OperatorShell>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <OperatorFrame params={params} section="verification">
          {(operator) => <Verification operator={operator} searchParams={searchParams} />}
        </OperatorFrame>
      </Suspense>
    </OperatorShell>
  );
}

async function Verification({ operator, searchParams }: { operator: ManagedOperator; searchParams: SearchParams }) {
  const { registered } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from('operator_documents')
    .select('id, kind, file_name, file_path, created_at, locked')
    .eq('operator_id', operator.id)
    .order('created_at', { ascending: false });
  const documents = data ?? [];
  const { data: signed } = documents.length
    ? await supabase.storage.from('operator-documents').createSignedUrls(documents.map((d) => d.file_path), 600)
    : { data: [] };
  const urls = new Map((signed ?? []).flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [])));
  const missing = missingDocuments(documents.map((d) => d.kind));
  const anyLocked = operator.verified || documents.some((d) => d.locked);

  return (
    <div className="space-y-6">
      {registered ? (
        <Alert role="status">
          <AlertDescription>{t('operatorDocs.registered')}</AlertDescription>
        </Alert>
      ) : null}
      <p className="text-muted-foreground">{t('operatorDocs.intro')}</p>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operatorDocs.requiredTitle')}</h2>
        </CardHeader>
        <CardContent className="space-y-3">
          <ul className="space-y-2">
            {REQUIRED_DOCUMENTS.map((group) => {
              const done = !missing.includes(group);
              const Icon = done ? CheckCircle2 : Circle;
              return (
                <li key={group} className="flex gap-2 text-sm">
                  <Icon
                    className={done ? 'mt-0.5 size-4 shrink-0 text-success-foreground' : 'mt-0.5 size-4 shrink-0 text-muted-foreground'}
                    aria-hidden="true"
                  />
                  <span>
                    <span className="sr-only">{done ? t('gettingStarted.done') : t('gettingStarted.todo')}: </span>
                    {t(`operatorDocs.required.${group}`)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted-foreground">{t('operatorDocs.optionalNote')}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operatorDocs.uploadTitle')}</h2>
        </CardHeader>
        <CardContent>
          <DocumentUpload operatorId={operator.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operatorDocs.listTitle')}</h2>
          {anyLocked ? <CardDescription>{t('operatorDocs.locked', { email: company.supportEmail })}</CardDescription> : null}
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('operatorDocs.none')}</p>
          ) : (
            <ul className="divide-y">
              {documents.map((doc) => {
                const url = urls.get(doc.file_path);
                return (
                  <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-start gap-2">
                      <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{t(`operatorDocs.kinds.${doc.kind as DocumentKind}`)}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          {doc.file_name} · {t('operatorDocs.uploadedOn', { date: formatDate(doc.created_at) })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {url ? (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={t('operatorDocs.viewLabel', { name: doc.file_name })}
                          className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                        >
                          {t('operatorDocs.view')}
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      ) : null}
                      {operator.verified || doc.locked ? null : (
                        <OperatorActionForm action={removeOperatorDocument}>
                          <input type="hidden" name="operatorId" value={operator.id} />
                          <input type="hidden" name="documentId" value={doc.id} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="sm"
                            data-confirm={t('operatorDocs.removeConfirm')}
                            aria-label={t('operatorDocs.removeLabel', { name: doc.file_name })}
                          >
                            {t('operatorDocs.remove')}
                          </Button>
                        </OperatorActionForm>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operatorDocs.requestTitle')}</h2>
          <CardDescription>{t('operatorDocs.requestIntro')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {operator.verified && operator.verified_at ? (
            <p className="text-sm font-medium">{t('operatorDocs.verifiedOn', { date: formatDate(operator.verified_at) })}</p>
          ) : operator.verification_requested_at ? (
            <p className="text-sm">{t('operatorDocs.requestedOn', { date: formatDate(operator.verification_requested_at) })}</p>
          ) : (
            <>
              {missing.length ? (
                <p className="text-sm text-muted-foreground">
                  {t('operatorDocs.missing', { items: missing.map((m) => t(`operatorDocs.missingLabels.${m}`)).join(', ') })}
                </p>
              ) : null}
              <OperatorActionForm action={requestVerification}>
                <input type="hidden" name="operatorId" value={operator.id} />
                <Button type="submit" disabled={missing.length > 0}>
                  {t('operatorDocs.request')}
                </Button>
              </OperatorActionForm>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
