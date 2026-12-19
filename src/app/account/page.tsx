import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { BookOpen } from 'lucide-react';
import { Contributions } from '@/components/account/contributions';
import { DeleteAccountForm } from '@/components/account/delete-account-form';
import { ProfileForm } from '@/components/account/profile-form';
import { TierBadge } from '@/components/common/tier-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: t('account.title'),
  robots: { index: false },
};

export default function AccountPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <h1 className="text-2xl font-semibold">{t('account.title')}</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-card" />}>
        <AccountContent />
      </Suspense>
    </div>
  );
}

async function AccountContent() {
  const user = await requireUser('/account');
  const supabase = await createClient();
  const { data: saved } = await supabase
    .from('saved_treks')
    .select('created_at, treks(slug, name)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  const savedTreks = (saved ?? []).flatMap((row) => (row.treks ? [row.treks] : []));

  return (
    <>
      <Card>
        <CardContent className="space-y-4">
          {user.email ? (
            <p className="text-sm text-muted-foreground">{t('account.signedInAs', { email: user.email })}</p>
          ) : null}
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <dt className="text-sm font-medium">{t('account.tier')}</dt>
              <dd className="space-y-1">
                <TierBadge tier={user.profile.tier} />
                <p className="text-sm text-muted-foreground">{t(`tierHelp.${user.profile.tier}`)}</p>
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-sm font-medium">{t('account.roles')}</dt>
              <dd className="flex flex-wrap gap-1">
                {user.roles.length === 0 ? (
                  <span className="text-sm text-muted-foreground">{t('account.noRoles')}</span>
                ) : (
                  user.roles.map((r) => (
                    <Badge key={`${r.role}-${r.operator_id ?? ''}`} variant="outline">
                      {t(`roles.${r.role}`)}
                    </Badge>
                  ))
                )}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('logbook.title')}</h2>
          <CardDescription>{t('logbook.accountBody')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/account/logbook">
              <BookOpen aria-hidden="true" />
              {t('logbook.open')}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/u/${user.profile.handle}`}>{t('logbook.viewProfile')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/account/bookings">{t('bookings.title')}</Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('account.savedTitle')}</h2>
        </CardHeader>
        <CardContent>
          {savedTreks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('account.savedEmpty')}{' '}
              <Link href="/treks" className="font-medium text-primary underline-offset-4 hover:underline">
                {t('account.browseTreks')}
              </Link>
            </p>
          ) : (
            <ul className="space-y-2">
              {savedTreks.map((trek) => (
                <li key={trek.slug}>
                  <Link href={`/treks/${trek.slug}`} className="font-medium text-primary underline-offset-4 hover:underline">
                    {trek.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Contributions userId={user.id} tier={user.profile.tier} />

      <Card>
        <CardHeader>
          <h2 className="font-semibold">{t('account.profileTitle')}</h2>
          <CardDescription>{t('account.profileBody')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm profile={user.profile} />
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <h2 className="font-semibold">{t('account.delete.title')}</h2>
          <CardDescription>{t('account.delete.intro')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>{t('account.delete.removed')}</p>
            <p>{t('account.delete.kept')}</p>
          </div>
          <DeleteAccountForm />
        </CardContent>
      </Card>
    </>
  );
}
