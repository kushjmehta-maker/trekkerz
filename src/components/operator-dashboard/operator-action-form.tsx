'use client';

import { useActionState } from 'react';
import type { OperatorFormState } from '@/app/operator/actions';
import { cn } from 'cn';

type Action = (prev: OperatorFormState, formData: FormData) => Promise<OperatorFormState>;

/**
 * A small form for one operator action with server-rendered fields. A button's `data-confirm`
 * message is asked before submitting.
 */
export function OperatorActionForm({ action, children, className }: { action: Action; children: React.ReactNode; className?: string }) {
  const [state, formAction, pending] = useActionState(action, { status: 'idle' });
  return (
    <form
      action={formAction}
      className={cn('space-y-2', className)}
      onSubmit={(event) => {
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const message = submitter?.getAttribute('data-confirm');
        if (message && !window.confirm(message)) event.preventDefault();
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
