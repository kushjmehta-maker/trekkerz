'use client';

import { useActionState } from 'react';
import { addCertification, type CertFormState } from '@/app/account/logbook/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { t } from '@/lib/i18n';
import { CERT_TYPES } from '@/lib/logbook/evidence';
import type { CertificationFormValues } from '@/lib/validation/logbook';
import { EvidenceUpload } from './evidence-upload';
import { useSavedKey } from './use-saved-key';

const EMPTY: CertificationFormValues = { type: '', issuer: '', year: '', filePath: '' };

export function CertForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState<CertFormState, FormData>(addCertification, { status: 'idle' });
  const formKey = useSavedKey(state.savedAt);
  const values = state.status === 'error' && state.values ? state.values : EMPTY;
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const describedBy = (field: keyof CertificationFormValues, hint?: string) =>
    [errors[field] ? `cert-${field}-error` : null, hint].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-4">
      {state.status === 'saved' && state.message ? (
        <Alert role="status">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
      <form key={formKey} action={action} className="space-y-5" noValidate>
        {state.status === 'error' && state.message ? (
          <Alert variant="destructive">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <div className="space-y-2">
            <Label htmlFor="cert-type">{t('logbook.certType')}</Label>
            <NativeSelect
              key={`cert-type-${values.type}`}
              id="cert-type"
              name="type"
              defaultValue={values.type}
              aria-invalid={Boolean(errors.type)}
              aria-describedby={describedBy('type')}
            >
              <option value="" disabled>
                {t('logbook.certType')}
              </option>
              {CERT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`logbook.certTypes.${type}`)}
                </option>
              ))}
            </NativeSelect>
            <FieldError id="cert-type-error" message={errors.type} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cert-year">{t('logbook.year')}</Label>
            <Input
              id="cert-year"
              name="year"
              type="number"
              inputMode="numeric"
              min={1950}
              step={1}
              defaultValue={values.year}
              aria-invalid={Boolean(errors.year)}
              aria-describedby={describedBy('year')}
            />
            <FieldError id="cert-year-error" message={errors.year} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="cert-issuer">{t('logbook.issuer')}</Label>
          <Input
            id="cert-issuer"
            name="issuer"
            defaultValue={values.issuer}
            maxLength={160}
            aria-invalid={Boolean(errors.issuer)}
            aria-describedby={describedBy('issuer', 'cert-issuer-hint')}
          />
          <p id="cert-issuer-hint" className="text-sm text-muted-foreground">
            {t('logbook.issuerHint')}
          </p>
          <FieldError id="cert-issuer-error" message={errors.issuer} />
        </div>
        <div className="space-y-2">
          <span className="text-sm font-medium">{t('logbook.certFile')}</span>
          <EvidenceUpload userId={userId} id="cert-file" name="filePath" label={t('logbook.evidenceChoose')} error={errors.filePath} />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? t('logbook.submitting') : t('logbook.certSubmit')}
        </Button>
      </form>
    </div>
  );
}
