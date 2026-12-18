'use client';

import { useActionState, useState } from 'react';
import { createBatch, updateBatch, type OperatorFormState } from '@/app/operator/actions';
import { FieldError } from '@/components/common/field-error';
import { useSavedKey } from '@/components/logbook/use-saved-key';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { submitWithoutReset } from '@/components/common/submit-without-reset';
import { t } from '@/lib/i18n';
import { BATCH_STATUSES } from '@/lib/validation/operator-constants';

export interface BatchTrekOption {
  id: string;
  name: string;
  regionName: string;
  durationDays: number | null;
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Optional link to the departure's own page on the operator's website ("Book on website"). */
function BookingUrlField({ id, defaultValue, error }: { id: string; defaultValue: string; error?: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t('operator.batchBookingUrl')}</Label>
      <Input
        id={id}
        name="bookingUrl"
        type="url"
        inputMode="url"
        maxLength={500}
        placeholder="https://"
        defaultValue={defaultValue}
        aria-invalid={Boolean(error)}
        aria-describedby={[`${id}-hint`, error ? `${id}-error` : null].filter(Boolean).join(' ')}
      />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {t('operator.batchBookingUrlHint')}
      </p>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function StateMessage({ state }: { state: OperatorFormState }) {
  if (!state.message) return null;
  return (
    <Alert variant={state.status === 'error' ? 'destructive' : 'default'} role={state.status === 'error' ? 'alert' : 'status'}>
      <AlertDescription>{state.message}</AlertDescription>
    </Alert>
  );
}

export function BatchForm({
  operatorId,
  treks,
  showBookingUrl = false,
}: {
  operatorId: string;
  treks: BatchTrekOption[];
  showBookingUrl?: boolean;
}) {
  const [state, action, pending] = useActionState<OperatorFormState, FormData>(createBatch, { status: 'idle' });
  const formKey = useSavedKey(state.savedAt);
  return (
    <div className="space-y-4">
      {state.status === 'saved' ? <StateMessage state={state} /> : null}
      <BatchFields
        key={formKey}
        operatorId={operatorId}
        treks={treks}
        showBookingUrl={showBookingUrl}
        state={state}
        action={action}
        pending={pending}
      />
    </div>
  );
}

function BatchFields({
  operatorId,
  treks,
  showBookingUrl,
  state,
  action,
  pending,
}: {
  operatorId: string;
  treks: BatchTrekOption[];
  showBookingUrl: boolean;
  state: OperatorFormState;
  action: (formData: FormData) => void;
  pending: boolean;
}) {
  const echoed = state.status === 'error' ? (state.values as Record<string, string> | undefined) : undefined;
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const [trekId, setTrekId] = useState(echoed?.trekId ?? '');
  const [startDate, setStartDate] = useState(echoed?.startDate ?? '');
  const [endDate, setEndDate] = useState(echoed?.endDate ?? '');
  const [endTouched, setEndTouched] = useState(Boolean(echoed?.endDate));
  const regions = [...new Set(treks.map((trek) => trek.regionName))];
  const describedBy = (field: string) => (errors[field] ? `batch-${field}-error` : undefined);

  // Suggest the end date from the trek's usual duration until the operator edits it themselves.
  function suggestEnd(nextTrekId: string, nextStart: string) {
    const days = treks.find((trek) => trek.id === nextTrekId)?.durationDays;
    if (!endTouched && nextStart && days) setEndDate(addDays(nextStart, days - 1));
  }

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5" noValidate>
      <input type="hidden" name="operatorId" value={operatorId} />
      {state.status === 'error' ? <StateMessage state={state} /> : null}
      <div className="space-y-2">
        <Label htmlFor="batch-trekId">{t('operator.trek')}</Label>
        <NativeSelect
          id="batch-trekId"
          name="trekId"
          value={trekId}
          onChange={(e) => {
            setTrekId(e.target.value);
            suggestEnd(e.target.value, startDate);
          }}
          aria-invalid={Boolean(errors.trekId)}
          aria-describedby={describedBy('trekId')}
        >
          <option value="">{t('operator.chooseTrek')}</option>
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
        </NativeSelect>
        <FieldError id="batch-trekId-error" message={errors.trekId} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="batch-startDate">{t('operator.startDate')}</Label>
          <Input
            id="batch-startDate"
            name="startDate"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              suggestEnd(trekId, e.target.value);
            }}
            aria-invalid={Boolean(errors.startDate)}
            aria-describedby={describedBy('startDate')}
          />
          <FieldError id="batch-startDate-error" message={errors.startDate} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="batch-endDate">{t('operator.endDate')}</Label>
          <Input
            id="batch-endDate"
            name="endDate"
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setEndTouched(true);
            }}
            aria-invalid={Boolean(errors.endDate)}
            aria-describedby={describedBy('endDate')}
          />
          <FieldError id="batch-endDate-error" message={errors.endDate} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="batch-priceRupees">{t('operator.price')}</Label>
          <Input
            id="batch-priceRupees"
            name="priceRupees"
            inputMode="numeric"
            defaultValue={echoed?.priceRupees ?? ''}
            aria-invalid={Boolean(errors.priceRupees)}
            aria-describedby={describedBy('priceRupees')}
          />
          <FieldError id="batch-priceRupees-error" message={errors.priceRupees} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="batch-seatsTotal">{t('operator.seats')}</Label>
          <Input
            id="batch-seatsTotal"
            name="seatsTotal"
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            defaultValue={echoed?.seatsTotal ?? ''}
            aria-invalid={Boolean(errors.seatsTotal)}
            aria-describedby={describedBy('seatsTotal')}
          />
          <FieldError id="batch-seatsTotal-error" message={errors.seatsTotal} />
        </div>
      </div>
      {showBookingUrl ? <BookingUrlField id="batch-bookingUrl" defaultValue={echoed?.bookingUrl ?? ''} error={errors.bookingUrl} /> : null}
      <Button type="submit" disabled={pending}>
        {pending ? t('operator.saving') : t('operator.createBatch')}
      </Button>
    </form>
  );
}

/** Inline editor for one batch: price, seats and status. Dates and trek are fixed once booked. */
export function BatchEditor({
  operatorId,
  batch,
  label,
  showBookingUrl = false,
}: {
  operatorId: string;
  batch: { id: string; priceRupees: number; seatsTotal: number; status: (typeof BATCH_STATUSES)[number]; bookingUrl: string | null };
  label: string;
  showBookingUrl?: boolean;
}) {
  const [state, action, pending] = useActionState<OperatorFormState, FormData>(updateBatch, { status: 'idle' });
  // Opened at a point in time; a save after that closes the editor, an error keeps it open.
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const open = openedAt !== null && (state.savedAt === undefined || state.savedAt < openedAt);
  const echoed = state.status === 'error' ? (state.values as Record<string, string> | undefined) : undefined;
  const errors = state.status === 'error' ? (state.fieldErrors ?? {}) : {};
  const prefix = `edit-${batch.id}`;

  if (!open) {
    return (
      <div className="space-y-2">
        {state.status === 'saved' ? (
          <p className="text-sm text-muted-foreground" role="status">
            {state.message}
          </p>
        ) : null}
        <Button type="button" variant="outline" size="sm" aria-label={label} onClick={() => setOpenedAt(Date.now())}>
          {t('operator.edit')}
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="w-full space-y-3 rounded-lg border p-3">
      <input type="hidden" name="operatorId" value={operatorId} />
      <input type="hidden" name="batchId" value={batch.id} />
      {state.status === 'error' ? <StateMessage state={state} /> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor={`${prefix}-price`}>{t('operator.price')}</Label>
          <Input
            id={`${prefix}-price`}
            name="priceRupees"
            inputMode="numeric"
            defaultValue={echoed?.priceRupees ?? String(batch.priceRupees)}
            aria-invalid={Boolean(errors.priceRupees)}
            aria-describedby={errors.priceRupees ? `${prefix}-price-error` : undefined}
          />
          <FieldError id={`${prefix}-price-error`} message={errors.priceRupees} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${prefix}-seats`}>{t('operator.seats')}</Label>
          <Input
            id={`${prefix}-seats`}
            name="seatsTotal"
            type="number"
            min={1}
            max={200}
            defaultValue={echoed?.seatsTotal ?? String(batch.seatsTotal)}
            aria-invalid={Boolean(errors.seatsTotal)}
            aria-describedby={errors.seatsTotal ? `${prefix}-seats-error` : undefined}
          />
          <FieldError id={`${prefix}-seats-error`} message={errors.seatsTotal} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${prefix}-status`}>{t('operator.status')}</Label>
          <NativeSelect id={`${prefix}-status`} name="status" defaultValue={echoed?.status ?? batch.status}>
            {BATCH_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`operator.batchStatus.${status}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      {showBookingUrl ? (
        <BookingUrlField id={`${prefix}-bookingUrl`} defaultValue={echoed?.bookingUrl ?? batch.bookingUrl ?? ''} error={errors.bookingUrl} />
      ) : (
        <input type="hidden" name="bookingUrl" value={batch.bookingUrl ?? ''} />
      )}
      <p className="text-sm text-muted-foreground">{t('operator.cancelWarning')}</p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? t('operator.saving') : t('operator.update')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpenedAt(null)}>
          {t('operator.cancel')}
        </Button>
      </div>
    </form>
  );
}
