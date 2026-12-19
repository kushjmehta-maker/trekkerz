'use client';

import { useSearchParams } from 'next/navigation';
import { useActionState } from 'react';
import { emailLogin, type LoginState } from '@/app/login/actions';
import { OAuthButtons } from '@/components/auth/oauth-buttons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { OAuthProvider } from '@/lib/env';
import { t } from '@/lib/i18n';

const initialState: LoginState = { step: 'email', email: '' };

const urlErrors: Record<string, Parameters<typeof t>[0]> = {
  link: 'auth.linkFailed',
  oauth: 'auth.oauthFailed',
  dev: 'auth.genericError',
};

export function LoginForm({ providers }: { providers: OAuthProvider[] }) {
  const searchParams = useSearchParams();
  const next = searchParams.get('next') ?? '/account';
  const [state, action, pending] = useActionState(emailLogin, initialState);

  const urlErrorKey = urlErrors[searchParams.get('error') ?? ''];
  const showUrlError = state === initialState && urlErrorKey;
  const error = state.error ?? (showUrlError ? t(urlErrorKey) : undefined);

  return (
    <div className="space-y-6">
      {providers.length > 0 && state.step === 'email' ? (
        <>
          <OAuthButtons providers={providers} next={next} />
          <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            {t('auth.orEmail')}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}
      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={next} />

        {state.step === 'email' ? (
          <div className="space-y-2">
            <Label htmlFor="email">{t('auth.emailLabel')}</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              defaultValue={state.email}
              aria-invalid={Boolean(state.error)}
              aria-describedby={error ? 'login-error' : undefined}
            />
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {t('auth.codeSent', { email: state.email })}
            </p>
            <input type="hidden" name="email" value={state.email} />
            <div className="space-y-2">
              <Label htmlFor="token">{t('auth.codeLabel')}</Label>
              <Input
                id="token"
                name="token"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]*"
                maxLength={12}
                required
                autoFocus
                className="font-mono tracking-widest"
                aria-invalid={Boolean(state.error)}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>
          </>
        )}

        {error ? (
          <Alert variant="destructive" id="login-error">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {state.step === 'email' ? (
          <Button type="submit" name="intent" value="request" className="w-full" disabled={pending}>
            {pending ? t('auth.sending') : t('auth.sendCode')}
          </Button>
        ) : (
          <div className="flex flex-col gap-2">
            <Button type="submit" name="intent" value="verify" className="w-full" disabled={pending}>
              {pending ? t('auth.verifying') : t('auth.verify')}
            </Button>
            <Button type="submit" name="intent" value="reset" variant="ghost" className="w-full" disabled={pending}>
              {t('auth.useDifferentEmail')}
            </Button>
          </div>
        )}
      </form>

    </div>
  );
}
