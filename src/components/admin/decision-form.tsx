'use client';

import { useActionState } from 'react';
import type { DecisionState } from '@/app/admin/actions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Action = (prev: DecisionState, formData: FormData) => Promise<DecisionState>;

/** Approve/reject form for review queues. Each button submits its own `decision` value. */
export function DecisionForm({
  action,
  hidden,
  approveLabel,
  rejectLabel,
  noteLabel,
  compact = false,
}: {
  action: Action;
  hidden: Record<string, string>;
  approveLabel: string;
  rejectLabel: string;
  noteLabel?: string;
  compact?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { status: 'idle' });
  const noteId = `note-${Object.values(hidden).join('-')}`;
  return (
    <form action={formAction} className={compact ? 'flex flex-wrap items-center gap-2' : 'space-y-3'}>
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {noteLabel ? (
        <div className="space-y-1.5">
          <Label htmlFor={noteId}>{noteLabel}</Label>
          <Textarea id={noteId} name="note" rows={2} maxLength={1000} />
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="approve" size={compact ? 'sm' : 'default'} disabled={pending}>
          {approveLabel}
        </Button>
        <Button type="submit" name="decision" value="reject" variant="outline" size={compact ? 'sm' : 'default'} disabled={pending}>
          {rejectLabel}
        </Button>
      </div>
      {state.status === 'error' && state.message ? (
        <Alert variant="destructive" role="alert" className={compact ? 'w-full' : undefined}>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
    </form>
  );
}
