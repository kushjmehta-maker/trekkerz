import Link from 'next/link';
import { Lock } from 'lucide-react';
import { t } from '@/lib/i18n';

export function VerifiedOnly() {
  return (
    <div className="mx-auto max-w-lg space-y-3 py-12 text-center">
      <Lock className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
      <p className="text-muted-foreground">{t('contribute.verifiedOnly')}</p>
      <Link href="/account" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
        {t('nav.account')}
      </Link>
    </div>
  );
}
