import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccessDenied } from '@/components/common/access-denied';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { canAccessArea, operatorIds } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: t('operator.title'),
  robots: { index: false },
};

export default function OperatorPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
        <OperatorContent />
      </Suspense>
    </div>
  );
}

async function OperatorContent() {
  const user = await requireUser('/operator');
  if (!canAccessArea(user.roles, 'operator')) {
    return <AccessDenied roleLabel={t('roles.operator_admin')} />;
  }

  const supabase = await createClient();
  const { data: operators } = await supabase
    .from('operators')
    .select('id, name, verified, sponsored')
    .in('id', operatorIds(user.roles))
    .order('name');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t('operator.title')}</h1>
      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operator.manages')}</h2>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-2">
            {(operators ?? []).map((op) => (
              <li key={op.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{op.name}</span>
                {op.verified ? (
                  <Badge variant="success">{t('operator.verified')}</Badge>
                ) : (
                  <Badge variant="secondary">{t('operator.unverified')}</Badge>
                )}
                {op.sponsored ? <Badge variant="warning">{t('operator.sponsored')}</Badge> : null}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t('operator.placeholder')}</p>
        </CardContent>
      </Card>
    </div>
  );
}
