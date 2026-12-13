'use client';

import { useEffect, useState, useTransition } from 'react';
import { CreditCard, FlaskConical } from 'lucide-react';
import { confirmMockPayment, confirmRazorpayPayment, startPayment } from '@/app/book/actions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', handler: () => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function useSecondsLeft(expiresAt: string) {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  return seconds;
}

/** Pay for a held booking: Razorpay Checkout, or the test payment in development. */
export function PayPanel({
  bookingId,
  provider,
  amountMinor,
  currency,
  holdExpiresAt,
}: {
  bookingId: string;
  provider: 'razorpay' | 'mock';
  amountMinor: number;
  currency: string;
  holdExpiresAt: string;
}) {
  const seconds = useSecondsLeft(holdExpiresAt);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const expired = seconds === 0;
  const amount = formatMoney(amountMinor, currency);

  function payMock() {
    setMessage(null);
    setBusy(t('bookings.verifying'));
    startTransition(async () => {
      const result = await confirmMockPayment(bookingId);
      if (result.status === 'error') setMessage(result.message);
      setBusy(null);
    });
  }

  async function payRazorpay() {
    setMessage(null);
    setBusy(t('bookings.paying'));
    const [ready, order] = await Promise.all([loadCheckout(), startPayment(bookingId)]);
    if (order.status !== 'razorpay' || !ready || !window.Razorpay) {
      setBusy(null);
      setMessage(order.status === 'error' ? order.message : t('bookings.paymentError'));
      return;
    }
    const checkout = new window.Razorpay({
      key: order.keyId,
      amount: order.amountMinor,
      currency: order.currency,
      name: order.name,
      description: order.description,
      order_id: order.orderId,
      prefill: { email: order.email, contact: order.contact },
      theme: { color: '#176654' },
      // Close Checkout when the seat hold ends so nobody pays for seats that were released.
      timeout: Math.max(60, seconds ?? 60),
      handler: (response: RazorpayResponse) => {
        setBusy(t('bookings.verifying'));
        startTransition(async () => {
          const result = await confirmRazorpayPayment(bookingId, response);
          if (result.status === 'error') setMessage(result.message);
          setBusy(null);
        });
      },
      modal: {
        ondismiss: () => {
          setBusy(null);
          setMessage(t('bookings.paymentCancelled'));
        },
      },
    });
    checkout.on('payment.failed', () => setMessage(t('bookings.paymentFailed')));
    checkout.open();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium" aria-live="polite">
        {seconds === null
          ? '\u00a0'
          : expired
            ? t('bookings.holdExpired')
            : t('bookings.holdLeft', { minutes: Math.floor(seconds / 60), seconds: seconds % 60 })}
      </p>
      {message ? (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}
      {provider === 'mock' ? (
        <div className="space-y-2">
          <Button type="button" size="lg" onClick={payMock} disabled={expired || busy !== null}>
            <FlaskConical aria-hidden="true" />
            {busy ?? t('bookings.payTest', { amount })}
          </Button>
          <p className="text-sm text-muted-foreground">{t('bookings.testMode')}</p>
        </div>
      ) : (
        <Button type="button" size="lg" onClick={payRazorpay} disabled={expired || busy !== null}>
          <CreditCard aria-hidden="true" />
          {busy ?? t('bookings.pay', { amount })}
        </Button>
      )}
    </div>
  );
}
