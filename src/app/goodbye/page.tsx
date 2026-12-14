import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

export const metadata: Metadata = { title: t('goodbye.title'), robots: { index: false } };

/** Shown after someone deletes their account. */
export default function GoodbyePage() {
  return (
    <div className="mx-auto w-full max-w-md space-y-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">{t('goodbye.title')}</h1>
      <p className="text-muted-foreground">{t('goodbye.body')}</p>
      <Button asChild>
        <Link href="/treks">{t('goodbye.browse')}</Link>
      </Button>
    </div>
  );
}
