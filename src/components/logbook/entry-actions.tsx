'use client';

import { useActionState, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { attachLogEvidence, type SimpleState } from '@/app/account/logbook/actions';
import { FieldError } from '@/components/common/field-error';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { t } from '@/lib/i18n';
import { USER_EVIDENCE_TYPES } from '@/lib/logbook/evidence';
import { EvidenceUpload } from './evidence-upload';

/** Two-step delete: the first press asks for confirmation inline, so nothing is lost by a stray tap. */
export function DeleteEntryButton({
  id,
  label,
  action,
}: {
  id: string;
  label: string;
  action: (prev: SimpleState, formData: FormData) => Promise<SimpleState>;
}) {
  const [state, formAction, pending] = useActionState<SimpleState, FormData>(action, { status: 'idle' });
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button type="button" variant="ghost" size="sm" aria-label={label} onClick={() => setConfirming(true)}>
        <Trash2 aria-hidden="true" />
        {t('logbook.delete')}
      </Button>
    );
  }
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <span className="text-sm" role="status">
        {t('logbook.deleteConfirm')}
      </span>
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        {t('logbook.delete')}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
        {t('logbook.cancel')}
      </Button>
      {state.status === 'error' && state.message ? (
        <p className="w-full text-sm text-destructive" role="alert">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

/** For self-reported or rejected logs: upload evidence and send the log to moderators. */
export function AddEvidenceForm({ logId, userId }: { logId: string; userId: string }) {
  const [state, formAction, pending] = useActionState<SimpleState, FormData>(attachLogEvidence, { status: 'idle' });
  const [open, setOpen] = useState(false);
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const prefix = `evidence-${logId}`;

  if (state.status === 'saved') {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {state.message}
      </p>
    );
  }
  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {t('logbook.addEvidence')}
      </Button>
    );
  }
  return (
    <form action={formAction} className="w-full space-y-3 rounded-lg border p-3">
      <input type="hidden" name="logId" value={logId} />
      <div className="space-y-2">
        <Label htmlFor={`${prefix}-type`}>{t('logbook.evidenceType')}</Label>
        <NativeSelect
          id={`${prefix}-type`}
          name="evidenceType"
          defaultValue="certificate"
          aria-invalid={Boolean(errors.evidenceType)}
          aria-describedby={errors.evidenceType ? `${prefix}-type-error` : undefined}
        >
          {USER_EVIDENCE_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`logbook.evidenceTypes.${type}`)}
            </option>
          ))}
        </NativeSelect>
        <FieldError id={`${prefix}-type-error`} message={errors.evidenceType} />
      </div>
      <EvidenceUpload userId={userId} id={`${prefix}-file`} name="evidencePath" label={t('logbook.evidenceChoose')} error={errors.evidencePath} />
      {state.status === 'error' && state.message ? (
        <p className="text-sm text-destructive" role="alert">
          {state.message}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? t('logbook.submitting') : t('logbook.sendEvidence')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t('logbook.cancel')}
        </Button>
      </div>
    </form>
  );
}
