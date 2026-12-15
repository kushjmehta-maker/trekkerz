'use client';

import { useActionState } from 'react';
import type { ManageState } from '@/app/admin/manage-actions';
import { submitWithoutReset } from '@/components/common/submit-without-reset';
import { useSavedKey } from '@/components/logbook/use-saved-key';
import { cn } from 'cn';

type Action = (prev: ManageState, formData: FormData) => Promise<ManageState>;

/**
 * Form wrapper for admin actions with server-rendered fields. Buttons can carry a `data-confirm`
 * message, which is asked before submitting. What was typed stays after an error; after a
 * successful save the form remounts with the refreshed server values.
 */
export function ManageForm({ action, children, className }: { action: Action; children: React.ReactNode; className?: string }) {
  const [state, formAction, pending] = useActionState(action, { status: 'idle' });
  const formKey = useSavedKey(state.savedAt);
  return (
    <form
      key={formKey}
      action={formAction}
      className={cn('space-y-2', className)}
      onSubmit={(event) => {
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const message = submitter?.getAttribute('data-confirm');
        if (message && !window.confirm(message)) {
          event.preventDefault();
          return;
        }
        submitWithoutReset(formAction)(event);
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state.message ? (
        <p className={cn('text-sm', state.status === 'error' ? 'text-destructive' : 'text-muted-foreground')} role={state.status === 'error' ? 'alert' : 'status'}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
