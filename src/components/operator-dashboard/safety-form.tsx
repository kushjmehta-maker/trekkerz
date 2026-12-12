'use client';

import { useActionState } from 'react';
import { updateSafety, type OperatorFormState } from '@/app/operator/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/lib/i18n';
import type { SafetyField } from '@/lib/operators/disclosure';

export type SafetyFormValues = Record<SafetyField, string>;

const TRI_STATE: SafetyField[] = ['carriesOxygen', 'carriesSatPhone', 'insuranceIncluded'];

/** Every field can be left "Not disclosed"; yes/no questions use radio groups with that third option. */
export function SafetyForm({ operatorId, initial }: { operatorId: string; initial: SafetyFormValues }) {
  const [state, action, pending] = useActionState<OperatorFormState, FormData>(updateSafety, { status: 'idle' });
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const values = (state.values as SafetyFormValues | undefined) ?? initial;
  const label = (field: SafetyField) => t(`operatorSafety.fields.${field}`);
  const hint = (field: SafetyField) => t(`operatorSafety.hints.${field}`);
  const describedBy = (field: SafetyField) => [`safety-${field}-hint`, errors[field] ? `safety-${field}-error` : null].filter(Boolean).join(' ');

  const number = (field: SafetyField, max: number) => (
    <div className="space-y-2">
      <Label htmlFor={`safety-${field}`}>{label(field)}</Label>
      <Input
        id={`safety-${field}`}
        name={field}
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        step={1}
        defaultValue={values[field]}
        placeholder={t('operatorSafety.notDisclosed')}
        className="sm:max-w-48"
        aria-invalid={Boolean(errors[field])}
        aria-describedby={describedBy(field)}
      />
      <p id={`safety-${field}-hint`} className="text-sm text-muted-foreground">
        {hint(field)}
      </p>
      <FieldError id={`safety-${field}-error`} message={errors[field]} />
    </div>
  );

  const text = (field: SafetyField, max: number, rows = 2) => (
    <div className="space-y-2">
      <Label htmlFor={`safety-${field}`}>{label(field)}</Label>
      <Textarea
        id={`safety-${field}`}
        name={field}
        rows={rows}
        maxLength={max}
        defaultValue={values[field]}
        placeholder={t('operatorSafety.notDisclosed')}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={describedBy(field)}
      />
      <p id={`safety-${field}-hint`} className="text-sm text-muted-foreground">
        {hint(field)}
      </p>
      <FieldError id={`safety-${field}-error`} message={errors[field]} />
    </div>
  );

  return (
    <form action={action} className="space-y-6" noValidate key={state.savedAt ?? 0}>
      <input type="hidden" name="operatorId" value={operatorId} />
      {state.message ? (
        <Alert variant={state.status === 'error' ? 'destructive' : 'default'} role={state.status === 'error' ? 'alert' : 'status'}>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 sm:grid-cols-2">
        {number('trekkersPerGuide', 50)}
        {number('maxBatchSize', 200)}
      </div>
      {text('leaderCertifications', 500)}
      {text('firstAidLevel', 200, 1)}

      {TRI_STATE.map((field) => (
        <fieldset key={field} className="space-y-2" aria-describedby={`safety-${field}-hint`}>
          <legend className="text-sm font-medium">{label(field)}</legend>
          <p id={`safety-${field}-hint`} className="text-sm text-muted-foreground">
            {hint(field)}
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {(
              [
                ['yes', t('operatorSafety.yes')],
                ['no', t('operatorSafety.no')],
                ['', t('operatorSafety.notDisclosed')],
              ] as const
            ).map(([option, optionLabel]) => (
              <label key={option || 'none'} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={field}
                  value={option}
                  defaultChecked={values[field] === option}
                  className="size-4 accent-primary"
                />
                {optionLabel}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {text('cancellationPolicy', 2000, 4)}

      <Button type="submit" disabled={pending}>
        {pending ? t('operator.saving') : t('operator.save')}
      </Button>
    </form>
  );
}
