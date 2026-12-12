import { describe, expect, it } from 'vitest';
import { commissionMinor, formatMoney, fromMinor, toMinor } from '@/lib/money';

describe('money', () => {
  it('formats whole INR amounts without paise and with Indian grouping', () => {
    expect(formatMoney(1_250_000, 'INR')).toBe('₹12,500');
    expect(formatMoney(150_000_000, 'INR')).toBe('₹15,00,000');
  });

  it('keeps minor units when the amount is not whole', () => {
    expect(formatMoney(1_250_050, 'INR')).toBe('₹12,500.50');
  });

  it('respects currencies without minor units', () => {
    expect(formatMoney(5000, 'JPY', 'en-US')).toBe('¥5,000');
    expect(toMinor(5000, 'JPY')).toBe(5000);
  });

  it('converts major to minor units without floating point drift', () => {
    expect(toMinor(1.005, 'USD')).toBe(101);
    expect(toMinor(11950, 'INR')).toBe(1_195_000);
    expect(toMinor(-2.5, 'INR')).toBe(-250);
    expect(fromMinor(1_195_000, 'INR')).toBe(11950);
  });

  it('rejects non-integer minor amounts', () => {
    expect(() => formatMoney(10.5, 'INR')).toThrow(RangeError);
  });

  it('computes commission from basis points', () => {
    expect(commissionMinor(1_500_000, 1000)).toBe(150_000);
    expect(commissionMinor(999, 1250)).toBe(125);
    expect(() => commissionMinor(1000, 10_001)).toThrow(RangeError);
  });
});
