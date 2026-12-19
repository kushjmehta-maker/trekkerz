'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { CircleCheck } from 'lucide-react';
import { createTrekDraft, proposeRevision, type ContributeFormState } from '@/app/contribute/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { difficultyLabel } from '@/lib/format';
import { t, type MessageKey } from '@/lib/i18n';
import { parseDaysJson, type DayFormRow } from '@/lib/treks/day-form';
import { DaysEditor } from './days-editor';
import { GpxUpload } from './gpx-upload';

export type TrekFormValues = {
  name?: string;
  regionId?: string;
  startLat?: string;
  startLng?: string;
  summary: string;
  difficulty: string;
  maxAltitudeM: string;
  distanceKm: string;
  bestMonths: string[];
  startPointName: string;
  permitsText: string;
  accessText: string;
  medicalHelpText: string;
  networkText: string;
  safetyNotes: string;
  days: DayFormRow[];
  note?: string;
};

type Props = {
  userId: string;
  styleUrl: string;
  initial: TrekFormValues;
} & (
  | { mode: 'edit'; trekId: string; trekName: string; trekSlug: string; start: [number, number] | null }
  | { mode: 'new'; regions: Array<{ id: string; name: string }> }
);

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function TrekContentForm(props: Props) {
  const [state, action, pending] = useActionState<ContributeFormState, FormData>(
    props.mode === 'edit' ? proposeRevision : createTrekDraft,
    { status: 'idle' },
  );

  if (state.status === 'success') {
    return (
      <div className="space-y-4 rounded-card border bg-card p-6 text-center">
        <CircleCheck className="mx-auto size-8 text-primary" aria-hidden="true" />
        <p role="status" className="font-medium">
          {state.message}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {props.mode === 'edit' ? (
            <Button asChild variant="outline">
              <Link href={`/treks/${props.trekSlug}`}>{props.trekName}</Link>
            </Button>
          ) : null}
          <Button asChild>
            <Link href="/account#contributions">{t('contribute.yourContributions')}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const errors = state.fieldErrors ?? {};
  const echoed = state.values as Record<string, unknown> | undefined;
  const value = (key: keyof TrekFormValues) =>
    echoed && typeof echoed[key] === 'string' ? (echoed[key] as string) : ((props.initial[key] as string | undefined) ?? '');
  const months = echoed && Array.isArray(echoed.bestMonths) ? (echoed.bestMonths as string[]) : props.initial.bestMonths;
  const days = parseDaysJson(echoed?.days) ?? props.initial.days;
  const described = (field: string, hint?: string) =>
    [errors[field] ? `${field}-error` : null, hint].filter(Boolean).join(' ') || undefined;

  const text = (field: keyof TrekFormValues, label: MessageKey, opts: { rows?: number; max: number; hint?: MessageKey }) => (
    <div className="space-y-1.5">
      <Label htmlFor={field}>{t(label)}</Label>
      {opts.rows ? (
        <Textarea
          id={field}
          name={field}
          rows={opts.rows}
          maxLength={opts.max}
          defaultValue={value(field)}
          aria-invalid={Boolean(errors[field])}
          aria-describedby={described(field, opts.hint ? `${field}-hint` : undefined)}
        />
      ) : (
        <Input
          id={field}
          name={field}
          maxLength={opts.max}
          defaultValue={value(field)}
          aria-invalid={Boolean(errors[field])}
          aria-describedby={described(field, opts.hint ? `${field}-hint` : undefined)}
        />
      )}
      {opts.hint ? (
        <p id={`${field}-hint`} className="text-xs text-muted-foreground">
          {t(opts.hint)}
        </p>
      ) : null}
      <FieldError id={`${field}-error`} message={errors[field]} />
    </div>
  );

  const number = (field: keyof TrekFormValues, label: MessageKey, step: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={field}>{t(label)}</Label>
      <Input
        id={field}
        name={field}
        type="number"
        inputMode="decimal"
        step={step}
        defaultValue={value(field)}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={described(field)}
      />
      <FieldError id={`${field}-error`} message={errors[field]} />
    </div>
  );

  return (
    <form action={action} className="space-y-8" noValidate>
      {props.mode === 'edit' ? <input type="hidden" name="trekId" value={props.trekId} /> : null}

      <section className="space-y-4" aria-labelledby="basics-title">
        <h2 id="basics-title" className="text-lg font-semibold">
          {t('contribute.basics')}
        </h2>
        {props.mode === 'new' ? (
          <>
            {text('name', 'contribute.name', { max: 120 })}
            <div className="space-y-1.5">
              <Label htmlFor="regionId">{t('contribute.region')}</Label>
              {/* Keyed so it remounts with the echoed value: React ignores defaultValue changes on a mounted <select>. */}
              <NativeSelect
                key={`region-${value('regionId')}`}
                id="regionId"
                name="regionId"
                defaultValue={value('regionId')}
                aria-invalid={Boolean(errors.regionId)}
                aria-describedby={described('regionId')}
              >
                <option value="">{t('atlas.any')}</option>
                {props.regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </NativeSelect>
              <FieldError id="regionId-error" message={errors.regionId} />
            </div>
          </>
        ) : null}
        {text('summary', 'contribute.summary', { rows: 4, max: 2000 })}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="difficulty">{t('contribute.difficulty')}</Label>
            <NativeSelect
              key={`difficulty-${value('difficulty')}`}
              id="difficulty"
              name="difficulty"
              defaultValue={value('difficulty')}
              aria-describedby={described('difficulty')}
            >
              {[1, 2, 3, 4, 5].map((level) => (
                <option key={level} value={level}>
                  {level} · {difficultyLabel(level)}
                </option>
              ))}
            </NativeSelect>
            <FieldError id="difficulty-error" message={errors.difficulty} />
          </div>
          {number('maxAltitudeM', 'contribute.maxAltitude', '1')}
          {number('distanceKm', 'contribute.distance', '0.1')}
        </div>
        <fieldset className="space-y-2" aria-describedby={described('bestMonths')}>
          <legend className="text-sm font-medium">{t('contribute.bestMonths')}</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {MONTHS.map((m) => (
              <label key={m} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-secondary">
                <input type="checkbox" name="bestMonths" value={m} defaultChecked={months.includes(String(m))} className="accent-primary" />
                {t(`months.${m}` as MessageKey)}
              </label>
            ))}
          </div>
          <FieldError id="bestMonths-error" message={errors.bestMonths} />
        </fieldset>
        {text('startPointName', 'contribute.startPointName', { max: 120 })}
        {props.mode === 'new' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {number('startLat', 'contribute.startLat', 'any')}
            {number('startLng', 'contribute.startLng', 'any')}
            <p className="text-xs text-muted-foreground sm:col-span-2">{t('contribute.coordinatesHint')}</p>
          </div>
        ) : null}
      </section>

      <section className="space-y-4" aria-labelledby="practical-title">
        <h2 id="practical-title" className="text-lg font-semibold">
          {t('contribute.practical')}
        </h2>
        {text('permitsText', 'contribute.permits', { rows: 3, max: 2000 })}
        {text('accessText', 'contribute.access', { rows: 3, max: 2000 })}
        {text('medicalHelpText', 'contribute.medical', { rows: 2, max: 2000 })}
        {text('networkText', 'contribute.network', { rows: 2, max: 2000 })}
        {text('safetyNotes', 'contribute.safetyNotes', { rows: 3, max: 2000, hint: 'contribute.safetyNotesHint' })}
      </section>

      <DaysEditor initial={days} error={errors.days} />

      <GpxUpload
        userId={props.userId}
        styleUrl={props.styleUrl}
        start={props.mode === 'edit' ? props.start : null}
        name={props.mode === 'edit' ? props.trekName : value('name') || t('contribute.newTitle')}
        error={errors.gpxPath}
      />

      {props.mode === 'edit' ? text('note', 'contribute.note', { rows: 3, max: 500, hint: 'contribute.noteHint' }) : null}

      <div aria-live="polite">
        {state.message ? (
          <Alert variant="destructive">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : Object.keys(errors).length > 0 ? (
          <Alert variant="destructive">
            <AlertDescription>{Object.values(errors)[0]}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t('contribute.submitting') : props.mode === 'edit' ? t('contribute.submitEdit') : t('contribute.submitNew')}
      </Button>
    </form>
  );
}
