'use client';

import { useActionState } from 'react';
import { registerOperator, updateOperatorProfile, type OperatorFormState } from '@/app/operator/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/lib/i18n';

export interface OperatorProfileValues {
  name: string;
  description: string;
  website: string;
  licenceInfo: string;
  contactEmail: string;
  regionIds: string[];
}

export function OperatorProfileForm({
  mode,
  operatorId,
  regions,
  initial,
}: {
  mode: 'register' | 'edit';
  operatorId?: string;
  regions: { id: string; name: string }[];
  initial: OperatorProfileValues;
}) {
  const [state, action, pending] = useActionState<OperatorFormState, FormData>(
    mode === 'register' ? registerOperator : updateOperatorProfile,
    { status: 'idle' },
  );
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const echoed = state.status === 'error' ? state.values : undefined;
  const value = (key: Exclude<keyof OperatorProfileValues, 'regionIds'>) =>
    typeof echoed?.[key] === 'string' ? (echoed[key] as string) : initial[key];
  const selectedRegions = Array.isArray(echoed?.regionIds) ? (echoed.regionIds as string[]) : initial.regionIds;
  const describedBy = (field: string, hint?: string) =>
    [errors[field] ? `op-${field}-error` : null, hint].filter(Boolean).join(' ') || undefined;

  const text = (field: 'name' | 'website' | 'contactEmail', label: string, extra: React.ComponentProps<typeof Input>, hint?: string) => (
    <div className="space-y-2">
      <Label htmlFor={`op-${field}`}>{label}</Label>
      <Input
        id={`op-${field}`}
        name={field}
        defaultValue={value(field)}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={describedBy(field, hint ? `op-${field}-hint` : undefined)}
        {...extra}
      />
      {hint ? (
        <p id={`op-${field}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <FieldError id={`op-${field}-error`} message={errors[field]} />
    </div>
  );

  return (
    <form action={action} className="space-y-5" noValidate>
      {operatorId ? <input type="hidden" name="operatorId" value={operatorId} /> : null}
      {state.message ? (
        <Alert variant={state.status === 'error' ? 'destructive' : 'default'} role={state.status === 'error' ? 'alert' : 'status'}>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      {text('name', t('operator.name'), { maxLength: 120, required: true, autoComplete: 'organization' })}

      <div className="space-y-2">
        <Label htmlFor="op-description">{t('operator.description')}</Label>
        <Textarea
          id="op-description"
          name="description"
          rows={4}
          maxLength={4000}
          defaultValue={value('description')}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={describedBy('description')}
        />
        <FieldError id="op-description-error" message={errors.description} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {text('website', t('operator.website'), { type: 'url', inputMode: 'url', maxLength: 300, placeholder: 'https://' }, t('operator.websiteHint'))}
        {text('contactEmail', t('operator.contactEmail'), { type: 'email', inputMode: 'email', maxLength: 254, required: true, autoComplete: 'email' }, t('operator.contactEmailHint'))}
      </div>

      <div className="space-y-2">
        <Label htmlFor="op-licenceInfo">{t('operator.licenceInfo')}</Label>
        <Textarea
          id="op-licenceInfo"
          name="licenceInfo"
          rows={2}
          maxLength={1000}
          required
          defaultValue={value('licenceInfo')}
          aria-invalid={Boolean(errors.licenceInfo)}
          aria-describedby={describedBy('licenceInfo', 'op-licenceInfo-hint')}
        />
        <p id="op-licenceInfo-hint" className="text-sm text-muted-foreground">
          {t('operator.licenceHint')}
        </p>
        <FieldError id="op-licenceInfo-error" message={errors.licenceInfo} />
      </div>

      <fieldset className="space-y-2" aria-describedby={errors.regionIds ? 'op-regionIds-error' : undefined}>
        <legend className="text-sm font-medium">{t('operator.regions')}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2" key={selectedRegions.join(',')}>
          {regions.map((region) => (
            <label key={region.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="regionIds"
                value={region.id}
                defaultChecked={selectedRegions.includes(region.id)}
                className="size-4 accent-primary"
              />
              {region.name}
            </label>
          ))}
        </div>
        <FieldError id="op-regionIds-error" message={errors.regionIds} />
      </fieldset>

      <Button type="submit" disabled={pending}>
        {pending ? t('operator.saving') : mode === 'register' ? t('operator.registerSubmit') : t('operator.save')}
      </Button>
    </form>
  );
}
