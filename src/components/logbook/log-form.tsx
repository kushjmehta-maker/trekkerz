'use client';

import { useActionState, useState } from 'react';
import { addTrekLog, type LogFormState } from '@/app/account/logbook/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { submitWithoutReset } from '@/components/common/submit-without-reset';
import { t } from '@/lib/i18n';
import { OTHER_TREK, USER_EVIDENCE_TYPES } from '@/lib/logbook/evidence';
import type { TrekLogFormValues } from '@/lib/validation/logbook';
import { EvidenceUpload } from './evidence-upload';
import { useSavedKey } from './use-saved-key';

export interface TrekOption {
  id: string;
  name: string;
  regionName: string;
  maxAltitudeM: number | null;
}

const EMPTY: TrekLogFormValues = {
  operatorId: '',
  trekId: '',
  customName: '',
  startDate: '',
  endDate: '',
  maxAltitudeM: '',
  evidenceType: '',
  evidencePath: '',
};

export interface OperatorOption {
  id: string;
  name: string;
}

export function LogForm({ userId, treks, operators }: { userId: string; treks: TrekOption[]; operators: OperatorOption[] }) {
  const [state, action, pending] = useActionState<LogFormState, FormData>(addTrekLog, { status: 'idle' });
  const formKey = useSavedKey(state.savedAt);
  return (
    <div className="space-y-4">
      {state.status === 'saved' && state.message ? (
        <Alert role="status">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
      {/* Remounts empty after each successful save, including the uploaded-file state. */}
      <LogFormFields key={formKey} userId={userId} treks={treks} operators={operators} state={state} action={action} pending={pending} />
    </div>
  );
}

function LogFormFields({
  userId,
  treks,
  operators,
  state,
  action,
  pending,
}: {
  userId: string;
  treks: TrekOption[];
  operators: OperatorOption[];
  state: LogFormState;
  action: (formData: FormData) => void;
  pending: boolean;
}) {
  const values = state.status === 'error' && state.values ? state.values : EMPTY;
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const [trekId, setTrekId] = useState(values.trekId);
  const selected = treks.find((trek) => trek.id === trekId);
  const regions = [...new Set(treks.map((trek) => trek.regionName))];
  const describedBy = (field: keyof TrekLogFormValues, hint?: string) =>
    [errors[field] ? `log-${field}-error` : null, hint].filter(Boolean).join(' ') || undefined;

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5" noValidate>
      {state.status === 'error' && state.message ? (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="log-trekId">{t('logbook.trek')}</Label>
        <NativeSelect
          id="log-trekId"
          name="trekId"
          value={trekId}
          onChange={(e) => setTrekId(e.target.value)}
          aria-invalid={Boolean(errors.trekId)}
          aria-describedby={describedBy('trekId')}
        >
          <option value="">{t('logbook.trekPlaceholder')}</option>
          {regions.map((region) => (
            <optgroup key={region} label={region}>
              {treks
                .filter((trek) => trek.regionName === region)
                .map((trek) => (
                  <option key={trek.id} value={trek.id}>
                    {trek.name}
                  </option>
                ))}
            </optgroup>
          ))}
          <option value={OTHER_TREK}>{t('logbook.otherTrek')}</option>
        </NativeSelect>
        <FieldError id="log-trekId-error" message={errors.trekId} />
      </div>

      {trekId === OTHER_TREK ? (
        <div className="space-y-2">
          <Label htmlFor="log-customName">{t('logbook.customName')}</Label>
          <Input
            id="log-customName"
            name="customName"
            defaultValue={values.customName}
            maxLength={120}
            aria-invalid={Boolean(errors.customName)}
            aria-describedby={describedBy('customName', 'log-customName-hint')}
          />
          <p id="log-customName-hint" className="text-sm text-muted-foreground">
            {t('logbook.customNameHint')}
          </p>
          <FieldError id="log-customName-error" message={errors.customName} />
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="log-startDate">{t('logbook.startDate')}</Label>
          <Input
            id="log-startDate"
            name="startDate"
            type="date"
            defaultValue={values.startDate}
            aria-invalid={Boolean(errors.startDate)}
            aria-describedby={describedBy('startDate')}
          />
          <FieldError id="log-startDate-error" message={errors.startDate} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="log-endDate">{t('logbook.endDate')}</Label>
          <Input
            id="log-endDate"
            name="endDate"
            type="date"
            defaultValue={values.endDate}
            aria-invalid={Boolean(errors.endDate)}
            aria-describedby={describedBy('endDate')}
          />
          <FieldError id="log-endDate-error" message={errors.endDate} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="log-maxAltitudeM">{t('logbook.maxAltitude')}</Label>
        <Input
          id="log-maxAltitudeM"
          name="maxAltitudeM"
          type="number"
          inputMode="numeric"
          min={0}
          max={8849}
          step={1}
          placeholder={selected?.maxAltitudeM?.toString() ?? ''}
          defaultValue={values.maxAltitudeM}
          className="sm:max-w-48"
          aria-invalid={Boolean(errors.maxAltitudeM)}
          aria-describedby={describedBy('maxAltitudeM', 'log-maxAltitudeM-hint')}
        />
        <p id="log-maxAltitudeM-hint" className="text-sm text-muted-foreground">
          {t('logbook.maxAltitudeHint')}
        </p>
        <FieldError id="log-maxAltitudeM-error" message={errors.maxAltitudeM} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="log-operatorId">{t('logbook.operator')}</Label>
        <NativeSelect
          key={`operator-${values.operatorId}`}
          id="log-operatorId"
          name="operatorId"
          defaultValue={values.operatorId}
          aria-describedby={describedBy('operatorId', 'log-operatorId-hint')}
        >
          <option value="">{t('logbook.operatorNone')}</option>
          {operators.map((operator) => (
            <option key={operator.id} value={operator.id}>
              {operator.name}
            </option>
          ))}
        </NativeSelect>
        <p id="log-operatorId-hint" className="text-sm text-muted-foreground">
          {t('logbook.operatorHint')}
        </p>
        <FieldError id="log-operatorId-error" message={errors.operatorId} />
      </div>

      <fieldset className="space-y-3 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">{t('logbook.evidenceTitle')}</legend>
        <p id="log-evidence-hint" className="text-sm text-muted-foreground">
          {t('logbook.evidenceHint')}
        </p>
        <div className="space-y-2">
          <Label htmlFor="log-evidenceType">{t('logbook.evidenceType')}</Label>
          <NativeSelect
            key={`evidence-${values.evidenceType}`}
            id="log-evidenceType"
            name="evidenceType"
            defaultValue={values.evidenceType}
            aria-invalid={Boolean(errors.evidenceType)}
            aria-describedby={describedBy('evidenceType', 'log-evidence-hint')}
          >
            <option value="">{t('logbook.evidenceTypeNone')}</option>
            {USER_EVIDENCE_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`logbook.evidenceTypes.${type}`)}
              </option>
            ))}
          </NativeSelect>
          <FieldError id="log-evidenceType-error" message={errors.evidenceType} />
        </div>
        <EvidenceUpload
          userId={userId}
          id="log-evidenceFile"
          name="evidencePath"
          label={t('logbook.evidenceChoose')}
          error={errors.evidencePath}
        />
      </fieldset>

      <Button type="submit" disabled={pending}>
        {pending ? t('logbook.submitting') : t('logbook.submit')}
      </Button>
    </form>
  );
}
