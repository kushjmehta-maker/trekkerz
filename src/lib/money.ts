// Money is always an integer amount in minor units (paise, cents) plus an ISO 4217 code.

export interface Money {
  amountMinor: number;
  currency: string;
}

const DEFAULT_LOCALE = 'en-IN';

export function minorUnitDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Convert a major-unit amount (e.g. rupees) to integer minor units, rounding half away from zero. */
export function toMinor(amountMajor: number, currency: string): number {
  const factor = 10 ** minorUnitDigits(currency);
  const scaled = amountMajor * factor;
  return Math.sign(scaled) * Math.round(Math.abs(scaled) + Number.EPSILON * Math.abs(scaled));
}

export function fromMinor(amountMinor: number, currency: string): number {
  assertMinor(amountMinor);
  return amountMinor / 10 ** minorUnitDigits(currency);
}

/** Format for display. Whole amounts drop the decimals (₹12,500), others keep them (₹12,500.50). */
export function formatMoney(amountMinor: number, currency: string, locale = DEFAULT_LOCALE): string {
  assertMinor(amountMinor);
  const digits = minorUnitDigits(currency);
  const whole = amountMinor % 10 ** digits === 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : digits,
    maximumFractionDigits: digits,
  }).format(amountMinor / 10 ** digits);
}

/** Commission in basis points (1000 = 10%), rounded to the nearest minor unit. */
export function commissionMinor(amountMinor: number, commissionBps: number): number {
  assertMinor(amountMinor);
  if (!Number.isInteger(commissionBps) || commissionBps < 0 || commissionBps > 10_000) {
    throw new RangeError(`Invalid commission basis points: ${commissionBps}`);
  }
  return Math.round((amountMinor * commissionBps) / 10_000);
}

function assertMinor(amountMinor: number) {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`Money amounts must be integer minor units, got ${amountMinor}`);
  }
}
