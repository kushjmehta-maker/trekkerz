'use client';

import { useActionState } from 'react';
import { applyAsPartner, type ApplyState } from '@/app/partners/apply/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { t, type MessageKey } from '@/lib/i18n';

type Field = 'name' | 'city' | 'website' | 'mapsUrl' | 'contactName' | 'contactEmail' | 'contactPhone' | 'registrationInfo';

export function PartnerApplicationForm({ regions, defaultEmail }: { regions: { id: string; name: string }[]; defaultEmail: string }) {
  const [state, action, pending] = useActionState<ApplyState, FormData>(applyAsPartner, { status: 'idle' });
  if (state.status === 'sent') {
    return (
      <Alert role="status">
        <AlertDescription>{state.message}</AlertDescription>
      </Alert>
    );
  }
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const echoed = state.values ?? {};
  const describedBy = (field: string, hint?: boolean) =>
    [errors[field] ? `pa-${field}-error` : null, hint ? `pa-${field}-hint` : null].filter(Boolean).join(' ') || undefined;

  const text = (field: Field, label: MessageKey, extra: React.ComponentProps<typeof Input>, hint?: MessageKey, fallback = '') => (
    <div className="space-y-2">
      <Label htmlFor={`pa-${field}`}>{t(label)}</Label>
      <Input
        id={`pa-${field}`}
        name={field}
        defaultValue={echoed[field] ?? fallback}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={describedBy(field, Boolean(hint))}
        {...extra}
      />
      {hint ? (
        <p id={`pa-${field}-hint`} className="text-sm text-muted-foreground">
          {t(hint)}
        </p>
      ) : null}
      <FieldError id={`pa-${field}-error`} message={errors[field]} />
    </div>
  );

  return (
    <form action={action} className="space-y-5" noValidate>
      {state.message ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {text('name', 'partnerApply.name', { required: true, maxLength: 120, autoComplete: 'organization' })}
        {text('city', 'partnerApply.city', { required: true, maxLength: 80, autoComplete: 'address-level2' })}
        <div className="space-y-2">
          <Label htmlFor="pa-type">{t('partnerApply.type')}</Label>
          <NativeSelect
            id="pa-type"
            name="type"
            defaultValue={echoed.type ?? 'rental'}
            aria-invalid={Boolean(errors.type)}
            aria-describedby={describedBy('type')}
          >
            <option value="rental">{t('partnerApply.types.rental')}</option>
            <option value="retail">{t('partnerApply.types.retail')}</option>
          </NativeSelect>
          <FieldError id="pa-type-error" message={errors.type} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pa-regionId">{t('partnerApply.region')}</Label>
          <NativeSelect id="pa-regionId" name="regionId" defaultValue={echoed.regionId ?? ''}>
            <option value="">{t('partnerApply.regionNone')}</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        {text('website', 'partnerApply.website', { type: 'url', inputMode: 'url', maxLength: 300, placeholder: 'https://' })}
        {text('mapsUrl', 'partnerApply.mapsUrl', { type: 'url', inputMode: 'url', maxLength: 500, placeholder: 'https://maps.app.goo.gl/…' }, 'partnerApply.mapsHint')}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {text('contactName', 'partnerApply.contactName', { required: true, maxLength: 120, autoComplete: 'name' })}
        {text(
          'contactEmail',
          'partnerApply.contactEmail',
          { type: 'email', inputMode: 'email', required: true, maxLength: 254, autoComplete: 'email' },
          undefined,
          defaultEmail,
        )}
        {text('contactPhone', 'partnerApply.contactPhone', { type: 'tel', inputMode: 'tel', required: true, maxLength: 20, autoComplete: 'tel' }, 'partnerApply.phoneHint')}
        {text('registrationInfo', 'partnerApply.registrationInfo', { required: true, maxLength: 500 }, 'partnerApply.registrationHint')}
      </div>
      <div className="space-y-2">
        <Label htmlFor="pa-description">{t('partnerApply.description')}</Label>
        <Textarea
          id="pa-description"
          name="description"
          rows={4}
          maxLength={2000}
          defaultValue={echoed.description ?? ''}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={describedBy('description', true)}
        />
        <p id="pa-description-hint" className="text-sm text-muted-foreground">
          {t('partnerApply.descriptionHint')}
        </p>
        <FieldError id="pa-description-error" message={errors.description} />
      </div>
      <p className="text-sm text-muted-foreground">{t('partnerApply.privacyNote')}</p>
      <Button type="submit" disabled={pending}>
        {pending ? t('partnerApply.sending') : t('partnerApply.submit')}
      </Button>
    </form>
  );
}
