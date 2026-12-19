'use client';

import { useSearchParams } from 'next/navigation';
import { devLogin } from '@/app/login/actions';
import { Button } from '@/components/ui/button';
import { DEV_USERS } from '@/lib/auth/dev-users';
import { t } from '@/lib/i18n';

export function DevLogin() {
  const next = useSearchParams().get('next') ?? '/account';

  return (
    <section aria-labelledby="dev-login-title" className="rounded-card border border-dashed p-4">
      <h2 id="dev-login-title" className="text-sm font-semibold">
        {t('auth.devTitle')}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">{t('auth.devBody')}</p>
      <form action={devLogin} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input type="hidden" name="next" value={next} />
        {DEV_USERS.map((user) => (
          <Button key={user.key} type="submit" name="user" value={user.key} variant="secondary" size="sm">
            {t('auth.devSignInAs', { role: t(`devUsers.${user.key}`) })}
          </Button>
        ))}
      </form>
    </section>
  );
}
