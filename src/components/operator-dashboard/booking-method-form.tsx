'use client';

import { useActionState, useState } from 'react';
import { updateBookingMethod, type OperatorFormState } from '@/app/operator/actions';
import { FieldError } from '@/components/common/field-error';
import { submitWithoutReset } from '@/components/common/submit-without-reset';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { BookingMethod } from '@/lib/booking/cta';
import { t } from '@/lib/i18n';

/** How trekkers book this operator: its own website, contacting it, or Trekkerz (when offered). */
export function BookingMethodForm({
  operatorId,
  options,
  initial,
}: {
  operatorId: string;
  options: BookingMethod[];
  initial: { bookingMethod: BookingMethod; bookingUrl: string };
}) {
  const [state, action, pending] = useActionState<OperatorFormState, FormData>(updateBookingMethod, { status: 'idle' });
  const echoed = state.status === 'error' ? (state.values as Record<string, string> | undefined) : undefined;
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const [method, setMethod] = useState<BookingMethod>((echoed?.bookingMethod as BookingMethod | undefined) ?? initial.bookingMethod);

  return (
    // The radio buttons are controlled, so skip React's post-action form reset (see submitWithoutReset).
    <form onSubmit={submitWithoutReset(action)} className="space-y-4" noValidate>
      <input type="hidden" name="operatorId" value={operatorId} />
      {state.message ? (
        <Alert variant={state.status === 'error' ? 'destructive' : 'default'} role={state.status === 'error' ? 'alert' : 'status'}>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
      <fieldset className="space-y-3" aria-describedby={errors.bookingMethod ? 'bm-method-error' : undefined}>
        <legend className="sr-only">{t('bookingMethod.title')}</legend>
        {options.map((option) => (
          <label key={option} className="flex items-start gap-3 rounded-lg border p-3 text-sm has-[:checked]:border-primary">
            <input
              type="radio"
              name="bookingMethod"
              value={option}
              checked={method === option}
              onChange={() => setMethod(option)}
              className="mt-0.5 size-4 shrink-0 accent-primary"
              aria-describedby={`bm-${option}-hint`}
            />
            <span className="space-y-0.5">
              <span className="block font-medium">{t(`bookingMethod.options.${option}.label`)}</span>
              <span id={`bm-${option}-hint`} className="block text-muted-foreground">
                {t(`bookingMethod.options.${option}.hint`)}
              </span>
            </span>
          </label>
        ))}
        <FieldError id="bm-method-error" message={errors.bookingMethod} />
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="bm-bookingUrl">{t('bookingMethod.bookingUrl')}</Label>
        <Input
          id="bm-bookingUrl"
          name="bookingUrl"
          type="url"
          inputMode="url"
          maxLength={500}
          placeholder="https://"
          required={method === 'website'}
          defaultValue={echoed?.bookingUrl ?? initial.bookingUrl}
          aria-invalid={Boolean(errors.bookingUrl)}
          aria-describedby={['bm-bookingUrl-hint', errors.bookingUrl ? 'bm-bookingUrl-error' : null].filter(Boolean).join(' ')}
        />
        <p id="bm-bookingUrl-hint" className="text-sm text-muted-foreground">
          {t('bookingMethod.bookingUrlHint')}
        </p>
        <FieldError id="bm-bookingUrl-error" message={errors.bookingUrl} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? t('operator.saving') : t('bookingMethod.save')}
      </Button>
    </form>
  );
}
