'use client';

import { useActionState, useOptimistic } from 'react';
import { useFormStatus } from 'react-dom';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import {
  addConditionReport,
  answerQuestion,
  askQuestion,
  toggleSavedTrek,
  type CommunityFormState,
} from '@/app/treks/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/lib/i18n';

const idle: CommunityFormState = { status: 'idle' };

function FormMessage({ state }: { state: CommunityFormState }) {
  return (
    <div aria-live="polite">
      {state.message ? (
        <Alert variant={state.status === 'error' ? 'destructive' : 'default'} role="status">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

export function SubmitButton({
  children,
  pendingLabel = t('community.posting'),
  ...props
}: React.ComponentProps<typeof Button> & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}

export function AskQuestionForm({ trekId }: { trekId: string }) {
  const [state, action, pending] = useActionState(askQuestion, idle);
  const error = state.fieldErrors?.body ?? state.fieldErrors?.trekId;
  return (
    <form action={action} className="space-y-3 rounded-card border bg-card p-4" noValidate>
      <input type="hidden" name="trekId" value={trekId} />
      <div className="space-y-1.5">
        <Label htmlFor="question-body">{t('community.askLabel')}</Label>
        <Textarea
          id="question-body"
          name="body"
          rows={3}
          maxLength={2000}
          placeholder={t('community.askPlaceholder')}
          defaultValue={state.values?.body}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'question-body-error' : undefined}
        />
        <FieldError id="question-body-error" message={error} />
      </div>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? t('community.posting') : t('community.ask')}
      </Button>
    </form>
  );
}

export function AnswerForm({ questionId }: { questionId: string }) {
  const [state, action, pending] = useActionState(answerQuestion, idle);
  const id = `answer-${questionId}`;
  const error = state.fieldErrors?.body ?? state.fieldErrors?.questionId;
  return (
    <details className="group" open={state.status === 'error' || undefined}>
      <summary className="cursor-pointer text-sm font-medium text-primary underline-offset-4 hover:underline">
        {t('community.answer')}
      </summary>
      <form action={action} className="mt-3 space-y-3" noValidate>
        <input type="hidden" name="questionId" value={questionId} />
        <div className="space-y-1.5">
          <Label htmlFor={id}>{t('community.answerLabel')}</Label>
          <Textarea
            id={id}
            name="body"
            rows={3}
            maxLength={4000}
            defaultValue={state.values?.body}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
          />
          <FieldError id={`${id}-error`} message={error} />
        </div>
        <FormMessage state={state} />
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? t('community.posting') : t('community.answer')}
        </Button>
      </form>
    </details>
  );
}

export function ConditionReportForm({ trekId, defaultDate }: { trekId: string; defaultDate: string }) {
  const [state, action, pending] = useActionState(addConditionReport, idle);
  const errors = state.fieldErrors ?? {};
  const text = (name: 'snow' | 'weather' | 'trailStatus', label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`condition-${name}`}>{label}</Label>
      <Input
        id={`condition-${name}`}
        name={name}
        maxLength={200}
        defaultValue={state.values?.[name]}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `condition-${name}-error` : undefined}
      />
      <FieldError id={`condition-${name}-error`} message={errors[name]} />
    </div>
  );

  return (
    <details className="rounded-card border bg-card p-4" open={state.status === 'error' || undefined}>
      <summary className="cursor-pointer font-medium">{t('community.reportConditions')}</summary>
      <form action={action} className="mt-4 space-y-3" noValidate>
        <input type="hidden" name="trekId" value={trekId} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="condition-observedOn">{t('community.observedOn')}</Label>
            <Input
              id="condition-observedOn"
              name="observedOn"
              type="date"
              required
              defaultValue={state.values?.observedOn ?? defaultDate}
              aria-invalid={Boolean(errors.observedOn)}
              aria-describedby={errors.observedOn ? 'condition-observedOn-error' : undefined}
            />
            <FieldError id="condition-observedOn-error" message={errors.observedOn} />
          </div>
          {text('trailStatus', t('community.trailStatus'))}
          {text('snow', t('community.snow'))}
          {text('weather', t('community.weather'))}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="condition-note">{t('community.note')}</Label>
          <Textarea
            id="condition-note"
            name="note"
            rows={3}
            maxLength={2000}
            defaultValue={state.values?.note}
            aria-invalid={Boolean(errors.note)}
            aria-describedby={errors.note ? 'condition-note-error' : undefined}
          />
          <FieldError id="condition-note-error" message={errors.note} />
        </div>
        <FormMessage state={state} />
        <Button type="submit" disabled={pending}>
          {pending ? t('community.posting') : t('community.submitReport')}
        </Button>
      </form>
    </details>
  );
}

export function SaveTrekButton({ trekId, saved }: { trekId: string; saved: boolean }) {
  const [optimisticSaved, setOptimisticSaved] = useOptimistic(saved);
  return (
    <form
      action={async (formData) => {
        setOptimisticSaved(!optimisticSaved);
        await toggleSavedTrek(formData);
      }}
    >
      <input type="hidden" name="trekId" value={trekId} />
      <Button type="submit" size="sm" variant={optimisticSaved ? 'secondary' : 'outline'} aria-pressed={optimisticSaved}>
        {optimisticSaved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
        {optimisticSaved ? t('trekPage.saved') : t('trekPage.save')}
      </Button>
    </form>
  );
}
