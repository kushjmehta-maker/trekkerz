'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">{t('errors.title')}</h1>
      <p className="mt-2 text-muted-foreground">{t('errors.body')}</p>
      <div className="mt-6 flex justify-center gap-3">
        <Button onClick={reset}>{t('errors.retry')}</Button>
        <Button asChild variant="outline">
          <Link href="/">{t('errors.home')}</Link>
        </Button>
      </div>
      {error.digest ? <p className="mt-6 text-xs text-muted-foreground">{t('errors.reference', { digest: error.digest })}</p> : null}
    </div>
  );
}
