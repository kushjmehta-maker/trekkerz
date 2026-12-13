'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { startBooking, type BookingFormState } from '@/app/book/actions';
import { FieldError } from '@/components/common/field-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { bookingAmounts, DEPOSIT_BPS, HOLD_MINUTES, MAX_TREKKERS, type PaymentMode } from '@/lib/booking/pricing';
import { submitWithoutReset } from '@/components/common/submit-without-reset';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';

export function BookingForm({
  batchId,
  priceMinor,
  currency,
  seatsLeft,
  defaultName,
}: {
  batchId: string;
  priceMinor: number;
  currency: string;
  seatsLeft: number;
  defaultName: string;
}) {
  const [state, action, pending] = useActionState<BookingFormState, FormData>(startBooking, { status: 'idle' });
  const values = state.values;
  const errors = state.fieldErrors ?? {};
  const maxCount = Math.min(seatsLeft, MAX_TREKKERS);
  const [count, setCount] = useState(Math.min(Number(values?.trekkersCount) || 1, maxCount));
  const [mode, setMode] = useState<PaymentMode>(values?.paymentMode === 'full' ? 'full' : 'deposit');
  const amounts = bookingAmounts(priceMinor, count, mode);
  const deposit = bookingAmounts(priceMinor, count, 'deposit');
  const money = (minor: number) => formatMoney(minor, currency);
  const describedBy = (field: string, hint?: string) => [errors[field] ? `${field}-error` : null, hint].filter(Boolean).join(' ') || undefined;

  const field = (name: string, label: string, props: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={describedBy(name, hint ? `${name}-hint` : undefined)}
        {...props}
      />
      {hint ? (
        <p id={`${name}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <FieldError id={`${name}-error`} message={errors[name]} />
    </div>
  );

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-8" noValidate>
      <input type="hidden" name="batchId" value={batchId} />
      {state.message ? (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <section className="space-y-4" aria-labelledby="trekkers-heading">
        <h2 id="trekkers-heading" className="text-lg font-semibold">
          {t('booking.trekkersTitle')}
        </h2>
        <div className="space-y-2 sm:max-w-48">
          <Label htmlFor="trekkersCount">{t('booking.trekkerCount')}</Label>
          <NativeSelect
            id="trekkersCount"
            name="trekkersCount"
            value={String(count)}
            onChange={(e) => setCount(Number(e.target.value))}
            aria-invalid={Boolean(errors.trekkersCount)}
            aria-describedby={describedBy('trekkersCount')}
          >
            {Array.from({ length: maxCount }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </NativeSelect>
          <FieldError id="trekkersCount-error" message={errors.trekkersCount} />
        </div>
        <ol className="space-y-4">
          {Array.from({ length: count }, (_, i) => (
            <li key={i} className="space-y-3 rounded-lg border p-4">
              <p className="text-sm font-medium">{t('booking.trekker', { n: i + 1 })}</p>
              <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                {field(`trekker-${i}-name`, t('booking.name'), {
                  defaultValue: values?.trekkers[i]?.name ?? (i === 0 ? defaultName : ''),
                  autoComplete: i === 0 ? 'name' : 'off',
                  maxLength: 80,
                })}
                {field(`trekker-${i}-age`, t('booking.age'), {
                  defaultValue: values?.trekkers[i]?.age ?? '',
                  type: 'number',
                  inputMode: 'numeric',
                  min: 5,
                  max: 90,
                })}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4" aria-labelledby="contact-heading">
        <h2 id="contact-heading" className="text-lg font-semibold">
          {t('booking.contactTitle')}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('contactName', t('booking.contactName'), { defaultValue: values?.contactName ?? defaultName, autoComplete: 'name', maxLength: 120 })}
          {field(
            'contactPhone',
            t('booking.contactPhone'),
            { defaultValue: values?.contactPhone ?? '', type: 'tel', inputMode: 'tel', autoComplete: 'tel', maxLength: 20 },
            t('booking.contactPhoneHint'),
          )}
        </div>
        <fieldset className="space-y-3">
          <legend className="font-medium">{t('booking.emergencyTitle')}</legend>
          <p className="text-sm text-muted-foreground">{t('booking.emergencyHint')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('emergencyName', t('booking.emergencyName'), { defaultValue: values?.emergencyName ?? '', maxLength: 120 })}
            {field('emergencyPhone', t('booking.emergencyPhone'), {
              defaultValue: values?.emergencyPhone ?? '',
              type: 'tel',
              inputMode: 'tel',
              maxLength: 20,
            })}
          </div>
        </fieldset>
      </section>

      <fieldset className="space-y-3">
        <legend className="text-lg font-semibold">{t('booking.paymentTitle')}</legend>
        {(['deposit', 'full'] as const).map((option) => (
          <label key={option} className="flex items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input
              type="radio"
              name="paymentMode"
              value={option}
              checked={mode === option}
              onChange={() => setMode(option)}
              className="mt-1 size-4 accent-primary"
            />
            <span className="space-y-0.5 text-sm">
              <span className="block font-medium">
                {option === 'deposit'
                  ? t('booking.payDeposit', { percent: DEPOSIT_BPS / 100, amount: money(deposit.payableNowMinor) })
                  : t('booking.payFull', { amount: money(amounts.totalMinor) })}
              </span>
              {option === 'deposit' ? (
                <span className="block text-muted-foreground">{t('booking.payDepositHint', { balance: money(deposit.balanceMinor) })}</span>
              ) : null}
            </span>
          </label>
        ))}
        <dl className="grid grid-cols-2 gap-1 rounded-lg bg-muted/50 p-3 text-sm" aria-live="polite">
          <dt>{t('booking.total')}</dt>
          <dd className="text-right tabular-nums">{money(amounts.totalMinor)}</dd>
          <dt className="font-semibold">{t('booking.payNow')}</dt>
          <dd className="text-right font-semibold tabular-nums">{money(amounts.payableNowMinor)}</dd>
          {amounts.balanceMinor > 0 ? (
            <>
              <dt>{t('booking.balanceLater')}</dt>
              <dd className="text-right tabular-nums">{money(amounts.balanceMinor)}</dd>
            </>
          ) : null}
        </dl>
      </fieldset>

      <div className="space-y-2">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="acceptTerms"
            defaultChecked={values?.acceptTerms === 'on'}
            className="mt-0.5 size-4 accent-primary"
            aria-invalid={Boolean(errors.acceptTerms)}
            aria-describedby={describedBy('acceptTerms')}
          />
          <span>{t('booking.terms')}</span>
        </label>
        <FieldError id="acceptTerms-error" message={errors.acceptTerms} />
        <p className="text-sm text-muted-foreground">
          {t('booking.policies')}{' '}
          <Link href="/refunds" target="_blank" className="text-primary underline-offset-4 hover:underline">
            {t('legal.refunds')}
          </Link>
          {' · '}
          <Link href="/terms" target="_blank" className="text-primary underline-offset-4 hover:underline">
            {t('legal.terms')}
          </Link>
        </p>
      </div>

      <div className="space-y-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t('booking.submitting') : t('booking.submit')}
        </Button>
        <p className="text-sm text-muted-foreground">{t('booking.holdNote', { minutes: HOLD_MINUTES })}</p>
      </div>
    </form>
  );
}
