'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { registerOperator, updateOperatorProfile, type OperatorFormState } from '@/app/operator/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { OPERATOR_TERMS_VERSION } from '@/lib/legal/operator-terms-version.mts';

export interface OperatorProfileValues {
  name: string;
  description: string;
  website: string;
  licenceInfo: string;
  contactEmail: string;
  legalName: string;
  businessAddress: string;
  contactPhone: string;
  regionIds: string[];
}

/** When the operator last accepted the operator terms, if ever. */
export interface TermsAcceptance {
  acceptedAt: string;
  version: string;
}

export function OperatorProfileForm({
  mode,
  operatorId,
  regions,
  initial,
  terms = null,
}: {
  mode: 'register' | 'edit';
  operatorId?: string;
  regions: { id: string; name: string }[];
  initial: OperatorProfileValues;
  terms?: TermsAcceptance | null;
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

  const termsCurrent = terms?.version === OPERATOR_TERMS_VERSION;
  const termsChecked = state.status === 'error' ? echoed?.acceptTerms === 'on' : false;

  const text = (
    field: 'name' | 'website' | 'contactEmail' | 'legalName' | 'contactPhone',
    label: string,
    extra: React.ComponentProps<typeof Input>,
    hint?: string,
  ) => (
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

      <fieldset className="space-y-4 rounded-lg border p-4" aria-describedby="op-business-intro">
        <legend className="px-1 text-sm font-medium">{t('operator.businessTitle')}</legend>
        <p id="op-business-intro" className="text-sm text-muted-foreground">
          {t('operator.businessIntro')}
        </p>
        {text('legalName', t('operator.legalName'), { maxLength: 200, required: true }, t('operator.legalNameHint'))}
        <div className="space-y-2">
          <Label htmlFor="op-businessAddress">{t('operator.businessAddress')}</Label>
          <Textarea
            id="op-businessAddress"
            name="businessAddress"
            rows={2}
            maxLength={500}
            required
            autoComplete="street-address"
            defaultValue={value('businessAddress')}
            aria-invalid={Boolean(errors.businessAddress)}
            aria-describedby={describedBy('businessAddress')}
          />
          <FieldError id="op-businessAddress-error" message={errors.businessAddress} />
        </div>
        {text('contactPhone', t('operator.contactPhone'), { type: 'tel', inputMode: 'tel', maxLength: 20, required: true, autoComplete: 'tel' }, t('operator.contactPhoneHint'))}
      </fieldset>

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

      {mode === 'edit' && termsCurrent && terms ? (
        <p className="text-sm text-muted-foreground">
          {t('operator.termsAccepted', { version: terms.version, date: formatDate(terms.acceptedAt) })}{' '}
          <Link href="/operator-terms" target="_blank" className="text-primary underline underline-offset-4">
            {t('operator.readTerms')}
            <span className="sr-only"> {t('common.newTab')}</span>
          </Link>
        </p>
      ) : (
        <div className="space-y-2">
          {mode === 'edit' ? (
            <p className="text-sm font-medium" id="op-terms-note">
              {terms ? t('operator.termsNew') : t('operator.termsNeeded')}
            </p>
          ) : null}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="acceptTerms"
              value="on"
              defaultChecked={termsChecked}
              required={mode === 'register'}
              className="mt-0.5 size-4 shrink-0 accent-primary"
              aria-invalid={Boolean(errors.acceptTerms)}
              aria-describedby={errors.acceptTerms ? 'op-acceptTerms-error' : undefined}
            />
            <span>{t('operator.acceptTerms')}</span>
          </label>
          <Link href="/operator-terms" target="_blank" className="inline-block text-sm text-primary underline-offset-4 hover:underline">
            {t('operator.readTerms')}
            <span className="sr-only"> {t('common.newTab')}</span>
          </Link>
          <FieldError id="op-acceptTerms-error" message={errors.acceptTerms} />
        </div>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? t('operator.saving') : mode === 'register' ? t('operator.registerSubmit') : t('operator.save')}
      </Button>
    </form>
  );
}
