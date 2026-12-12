import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DevLogin } from '@/components/auth/dev-login';
import { LoginForm } from '@/components/auth/login-form';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { devLoginEnabled, googleAuthEnabled } from '@/lib/env';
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
          <CardDescription>{t('auth.intro')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-28 w-full" />}>
            <LoginForm googleEnabled={googleAuthEnabled()} />
          </Suspense>
        </CardContent>
        <CardFooter>
          <p className="text-xs text-muted-foreground">{t('auth.terms')}</p>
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
