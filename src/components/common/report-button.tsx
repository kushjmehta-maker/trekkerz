'use client';

import { useActionState, useId, useState } from 'react';
import { Flag } from 'lucide-react';
import { submitReport, type ReportState } from '@/app/reports/actions';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { t, type MessageKey } from '@/lib/i18n';
import type { ReportEntity } from '@/lib/validation/report';

/**
 * Small "Report" link that opens an inline form. Safe to render in cached, signed-out markup:
 * the server action checks the session and asks signed-out visitors to sign in.
 */
export function ReportButton({ entityType, entityId }: { entityType: ReportEntity; entityId: string }) {
  const [state, action, pending] = useActionState<ReportState, FormData>(submitReport, { status: 'idle' });
  const [open, setOpen] = useState(false);
  const id = useId();
  const entity = t(`admin.reports.entity.${entityType}` as MessageKey).toLowerCase();

  if (state.status === 'sent') {
    return (
      <p className="text-xs text-muted-foreground" role="status">
        {state.message}
      </p>
    );
  }
  if (!open) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs text-muted-foreground"
        aria-label={t('report.label', { entity })}
        onClick={() => setOpen(true)}
      >
        <Flag className="size-3.5" aria-hidden="true" />
        {t('report.button')}
      </Button>
    );
  }
  return (
    <form action={action} className="w-full space-y-2 rounded-lg border p-3">
      <input type="hidden" name="entityType" value={entityType} />
      <input type="hidden" name="entityId" value={entityId} />
      <Label htmlFor={`${id}-reason`}>{t('report.reason')}</Label>
      <Textarea id={`${id}-reason`} name="reason" rows={3} maxLength={1000} required aria-describedby={`${id}-hint`} />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t('report.reasonHint')}
      </p>
      {state.status === 'error' && state.message ? (
        <p className="text-sm text-destructive" role="alert">
          {state.message}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {t('report.submit')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t('report.cancel')}
        </Button>
      </div>
    </form>
  );
}
