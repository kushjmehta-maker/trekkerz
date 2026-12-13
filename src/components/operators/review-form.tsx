'use client';

import { useActionState, useState } from 'react';
import { Star } from 'lucide-react';
import { submitReview, type ReviewFormState } from '@/app/operators/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { submitWithoutReset } from '@/components/common/submit-without-reset';
import { t } from '@/lib/i18n';
import { cn } from 'cn';

export interface ReviewableLog {
  id: string;
  label: string;
  /** Verified by a moderator with this operator, so the review will count toward the rating. */
  counts: boolean;
}

const SUB_RATINGS = [
  ['ratingSafety', 'reviewForm.ratingSafety'],
  ['ratingGuides', 'reviewForm.ratingGuides'],
  ['ratingFood', 'reviewForm.ratingFood'],
] as const;

export function ReviewForm({ operatorId, logs }: { operatorId: string; logs: ReviewableLog[] }) {
  const [state, action, pending] = useActionState<ReviewFormState, FormData>(submitReview, { status: 'idle' });
  const values = state.values;
  const errors = state.fieldErrors ?? {};
  const [logId, setLogId] = useState(values?.trekLogId ?? (logs.length === 1 ? logs[0].id : ''));
  const [overall, setOverall] = useState(values?.ratingOverall ?? '');
  const selected = logs.find((log) => log.id === logId);

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-6" noValidate>
      <input type="hidden" name="operatorId" value={operatorId} />
      {state.message ? (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="review-log">{t('reviewForm.trekLog')}</Label>
        <NativeSelect
          id="review-log"
          name="trekLogId"
          value={logId}
          onChange={(e) => setLogId(e.target.value)}
          aria-invalid={Boolean(errors.trekLogId)}
          aria-describedby={['review-log-status', errors.trekLogId ? 'review-log-error' : null].filter(Boolean).join(' ')}
        >
          <option value="">{t('reviewForm.chooseLog')}</option>
          {logs.map((log) => (
            <option key={log.id} value={log.id}>
              {log.label}
            </option>
          ))}
        </NativeSelect>
        <p id="review-log-status" className="text-sm text-muted-foreground" aria-live="polite">
          {selected ? (selected.counts ? t('reviewForm.willCount') : t('reviewForm.wontCount')) : null}
        </p>
        <FieldError id="review-log-error" message={errors.trekLogId} />
      </div>

      <fieldset className="space-y-2" aria-describedby={errors.ratingOverall ? 'review-overall-error' : undefined}>
        <legend className="text-sm font-medium">{t('reviewForm.ratingOverall')}</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer rounded-md p-1 has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50">
              <input
                type="radio"
                name="ratingOverall"
                value={n}
                checked={overall === String(n)}
                onChange={() => setOverall(String(n))}
                className="sr-only"
              />
              <Star
                className={cn('size-8', Number(overall) >= n ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground/50')}
                aria-hidden="true"
              />
              <span className="sr-only">{t('reviewForm.stars', { n })}</span>
            </label>
          ))}
        </div>
        <FieldError id="review-overall-error" message={errors.ratingOverall} />
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        {SUB_RATINGS.map(([field, label]) => (
          <div key={field} className="space-y-2">
            <Label htmlFor={`review-${field}`}>
              {t(label)} <span className="font-normal text-muted-foreground">({t('reviewForm.optional')})</span>
            </Label>
            <NativeSelect id={`review-${field}`} name={field} defaultValue={values?.[field] ?? ''} key={`${field}-${values?.[field] ?? ''}`}>
              <option value="">{t('reviewForm.noRating')}</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {t('reviewForm.stars', { n })}
                </option>
              ))}
            </NativeSelect>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <Label htmlFor="review-body">{t('reviewForm.body')}</Label>
        <Textarea
          id="review-body"
          name="body"
          rows={6}
          maxLength={5000}
          defaultValue={values?.body ?? ''}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={['review-body-hint', errors.body ? 'review-body-error' : null].filter(Boolean).join(' ')}
        />
        <p id="review-body-hint" className="text-sm text-muted-foreground">
          {t('reviewForm.bodyHint')}
        </p>
        <FieldError id="review-body-error" message={errors.body} />
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? t('reviewForm.submitting') : t('reviewForm.submit')}
      </Button>
    </form>
  );
}
