import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { DevLogin } from '@/components/auth/dev-login';
import { LoginForm } from '@/components/auth/login-form';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { devLoginEnabled, oauthProviders } from '@/lib/env';
import { t } from '@/lib/i18n';

export const metadata: Metadata = {
  title: t('nav.signIn'),
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-md space-y-6 px-4 py-10">
      <Card>
        <CardHeader>
          <h1 className="text-xl font-semibold">{t('auth.title')}</h1>
          <CardDescription>{oauthProviders().length ? t('auth.introProviders') : t('auth.intro')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-28 w-full" />}>
            <LoginForm providers={oauthProviders()} />
          </Suspense>
        </CardContent>
        <CardFooter className="flex-col items-start gap-2">
          <p className="text-xs text-muted-foreground">{t('auth.terms')}</p>
          <p className="text-xs">
            <Link href="/terms" className="text-primary underline-offset-4 hover:underline">
              {t('legal.terms')}
            </Link>
            {' · '}
            <Link href="/privacy" className="text-primary underline-offset-4 hover:underline">
              {t('legal.privacy')}
            </Link>
          </p>
        </CardFooter>
      </Card>
      {devLoginEnabled() ? (
        <Suspense fallback={null}>
          <DevLogin />
        </Suspense>
      ) : null}
    </div>
  );
}
