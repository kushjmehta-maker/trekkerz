import { Lock } from 'lucide-react';
import { t } from '@/lib/i18n';

export function AccessDenied({ roleLabel }: { roleLabel: string }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <Lock className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-semibold">{t('access.deniedTitle')}</h1>
      <p className="mt-2 text-muted-foreground">{t('access.deniedBody', { role: roleLabel })}</p>
    </div>
  );
}
