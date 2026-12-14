import 'server-only';

export type PaymentSetup =
  | { provider: 'razorpay'; keyId: string; keySecret: string }
  | { provider: 'mock' }
  | { provider: 'none' };

/**
 * Razorpay when its keys are configured. Otherwise the test-payment mock, but only outside
 * production (the database also refuses it unless the seed enabled it). In production with no
 * keys, bookings are switched off rather than faked.
 */
export function paymentSetup(): PaymentSetup {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (keyId && keySecret) return { provider: 'razorpay', keyId, keySecret };
  if (process.env.NODE_ENV !== 'production') return { provider: 'mock' };
  return { provider: 'none' };
}

export function webhookSecret(): string | null {
  return process.env.RAZORPAY_WEBHOOK_SECRET || null;
}

/** False in production until Razorpay keys are set: departures then show "Contact operator" instead of "Book". */
export function onlineBookingEnabled(): boolean {
  return paymentSetup().provider !== 'none';
}
