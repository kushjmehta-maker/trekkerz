'use client';

import { useActionState } from 'react';
import { markCompletion, type OperatorFormState } from '@/app/operator/actions';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

export function CompletionForm({ operatorId, bookingId, reference }: { operatorId: string; bookingId: string; reference: string }) {
  const [state, action, pending] = useActionState<OperatorFormState, FormData>(markCompletion, { status: 'idle' });
  return (
    <form action={action} className="flex flex-wrap items-center gap-2" aria-label={t('operatorBookings.markLabel', { reference })}>
      <input type="hidden" name="operatorId" value={operatorId} />
      <input type="hidden" name="bookingId" value={bookingId} />
      <Button type="submit" name="status" value="completed" size="sm" disabled={pending}>
        {t('operatorBookings.markCompleted')}
      </Button>
      <Button type="submit" name="status" value="no_show" size="sm" variant="outline" disabled={pending}>
        {t('operatorBookings.markNoShow')}
      </Button>
      {state.status === 'error' && state.message ? (
        <p className="w-full text-sm text-destructive" role="alert">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
