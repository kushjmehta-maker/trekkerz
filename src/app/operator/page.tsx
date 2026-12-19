import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { operatorIds } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: t('operator.title'),
  robots: { index: false },
};

export default function OperatorPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <h1 className="text-2xl font-semibold">{t('operator.title')}</h1>
      <Suspense fallback={<Skeleton className="h-48 w-full rounded-card" />}>
        <OperatorList />
      </Suspense>
    </div>
  );
}

async function OperatorList() {
  const user = await requireUser('/operator');
  const ids = operatorIds(user.roles);
  const supabase = await createClient();
  const { data: operators } = ids.length
    ? await supabase.from('operators').select('id, name, verified, listed, sponsored').in('id', ids).order('name')
    : { data: [] };

  return (
    <>
      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operator.manages')}</h2>
        </CardHeader>
        <CardContent>
          {(operators ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('operator.none')}</p>
          ) : (
            <ul className="divide-y">
              {(operators ?? []).map((op) => (
                <li key={op.id}>
                  <Link
                    href={`/operator/${op.id}`}
                    className="flex items-center justify-between gap-3 rounded-md py-3 hover:bg-muted/50"
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{op.name}</span>
                      <Badge variant={op.verified ? 'success' : 'secondary'}>
                        {op.verified ? t('operator.verified') : t('operator.unverified')}
                      </Badge>
                      {op.listed ? null : <Badge variant="warning">{t('operator.unlisted')}</Badge>}
                      {op.sponsored ? <Badge variant="outline">{t('operator.sponsored')}</Badge> : null}
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('operator.registerTitle')}</h2>
          <CardDescription>{t('operator.registerIntro')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant={ids.length ? 'outline' : 'default'}>
            <Link href="/operator/register">
              <Plus aria-hidden="true" />
              {t('operator.registerCta')}
            </Link>
          </Button>
        </CardContent>
      </Card>
    </>
  );
}
