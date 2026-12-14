'use client';

import { useActionState } from 'react';
import { deleteAccount, type DeleteAccountState } from '@/app/account/actions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { t } from '@/lib/i18n';

const initialState: DeleteAccountState = { status: 'idle' };

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, initialState);
  const error = state.status === 'error' ? state.message : undefined;
  return (
    <form action={action} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="delete-confirm">{t('account.delete.confirmLabel')}</Label>
        <Input
          id="delete-confirm"
          name="confirm"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          className="max-w-48"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'delete-error' : undefined}
        />
      </div>
      {error ? (
        <Alert variant="destructive" id="delete-error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? t('account.delete.deleting') : t('account.delete.submit')}
      </Button>
    </form>
  );
}
