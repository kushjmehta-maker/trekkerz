import type { Database } from '@/lib/supabase/database.types';

export type PaymentMode = Database['public']['Enums']['payment_mode'];

/** Deposit share in basis points. Must match private.deposit_bps() in the bookings migration. */
export const DEPOSIT_BPS = 2000;
/** Minutes a seat is held while the trekker pays. Must match private.hold_minutes(). */
export const HOLD_MINUTES = 15;
export const MAX_TREKKERS = 10;

export interface BookingAmounts {
  totalMinor: number;
  payableNowMinor: number;
  balanceMinor: number;
}

/** Same arithmetic as create_booking, used to show prices before the booking exists. */
export function bookingAmounts(priceMinor: number, trekkers: number, mode: PaymentMode): BookingAmounts {
  if (!Number.isSafeInteger(priceMinor) || priceMinor < 0) throw new RangeError('price must be integer minor units');
  if (!Number.isInteger(trekkers) || trekkers < 1) throw new RangeError('trekkers must be a positive integer');
  const totalMinor = priceMinor * trekkers;
  // Postgres round() on numeric rounds half away from zero; amounts are non-negative so Math.round matches.
  const payableNowMinor = mode === 'full' ? totalMinor : Math.round((totalMinor * DEPOSIT_BPS) / 10_000);
  return { totalMinor, payableNowMinor, balanceMinor: totalMinor - payableNowMinor };
}

/** Whether a pending booking's seat hold is still running at `now`. */
export function isHoldActive(holdExpiresAt: string | null, now: Date): boolean {
  return holdExpiresAt !== null && new Date(holdExpiresAt).getTime() > now.getTime();
}
