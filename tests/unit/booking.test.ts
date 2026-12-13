import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { bookingAmounts } from '@/lib/booking/pricing';
import { bookingConfirmationEmail, escapeHtml, operatorBookingEmail, type BookingEmailData } from '@/lib/email/templates';
import {
  createRazorpayOrder,
  paidOrderFromWebhook,
  signaturesMatch,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '@/lib/payments/razorpay';
import { bookingFieldErrors, bookingFromForm, bookingSchema } from '@/lib/validation/booking';

const SECRET = 'test_secret_abc';
const hmac = (payload: string, secret = SECRET) => createHmac('sha256', secret).update(payload).digest('hex');

describe('booking amounts', () => {
  it('matches create_booking: 20% deposit rounded to the nearest paise, or the full amount', () => {
    expect(bookingAmounts(1_250_000, 2, 'deposit')).toEqual({ totalMinor: 2_500_000, payableNowMinor: 500_000, balanceMinor: 2_000_000 });
    expect(bookingAmounts(1_250_000, 2, 'full')).toEqual({ totalMinor: 2_500_000, payableNowMinor: 2_500_000, balanceMinor: 0 });
    expect(bookingAmounts(333, 1, 'deposit').payableNowMinor).toBe(67);
    expect(() => bookingAmounts(100.5, 1, 'full')).toThrow(RangeError);
    expect(() => bookingAmounts(100, 0, 'full')).toThrow(RangeError);
  });
});

describe('Razorpay signatures', () => {
  it('verifies the checkout signature over order_id|payment_id', () => {
    const signature = hmac('order_1|pay_1');
    expect(verifyPaymentSignature('order_1', 'pay_1', signature, SECRET)).toBe(true);
    expect(verifyPaymentSignature('order_1', 'pay_2', signature, SECRET)).toBe(false);
    expect(verifyPaymentSignature('order_1', 'pay_1', signature, 'other_secret')).toBe(false);
  });

  it('verifies webhooks over the raw body and rejects malformed signatures', () => {
    const body = JSON.stringify({ event: 'payment.captured' });
    expect(verifyWebhookSignature(body, hmac(body), SECRET)).toBe(true);
    expect(verifyWebhookSignature(`${body} `, hmac(body), SECRET)).toBe(false);
    expect(signaturesMatch(hmac(body), 'not-hex')).toBe(false);
    expect(signaturesMatch(hmac(body), '')).toBe(false);
  });

  it('only treats captured payments and paid orders as confirmations', () => {
    const payment = { entity: { id: 'pay_1', order_id: 'order_1', status: 'captured' } };
    expect(paidOrderFromWebhook({ event: 'payment.captured', payload: { payment } })).toEqual({ orderId: 'order_1', paymentId: 'pay_1' });
    expect(paidOrderFromWebhook({ event: 'order.paid', payload: { payment } })).toEqual({ orderId: 'order_1', paymentId: 'pay_1' });
    expect(paidOrderFromWebhook({ event: 'payment.failed', payload: { payment } })).toBeNull();
    expect(paidOrderFromWebhook({ event: 'payment.captured', payload: { payment: { entity: { ...payment.entity, status: 'failed' } } } })).toBeNull();
    expect(paidOrderFromWebhook({ event: 'payment.captured' })).toBeNull();
  });

  it('creates orders with basic auth and refuses a mismatched amount', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ id: 'order_9', amount: 500_000, currency: 'INR', receipt: 'b1', status: 'created' }),
    );
    const order = await createRazorpayOrder(
      { keyId: 'rzp_test_x', keySecret: SECRET },
      { amountMinor: 500_000, currency: 'INR', bookingId: 'b1' },
      fetchMock as unknown as typeof fetch,
    );
    expect(order.id).toBe('order_9');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.razorpay.com/v1/orders');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from(`rzp_test_x:${SECRET}`).toString('base64')}`);
    expect(JSON.parse(init.body as string)).toMatchObject({ amount: 500_000, currency: 'INR', receipt: 'b1' });

    const wrong = vi.fn(async () => Response.json({ id: 'order_9', amount: 1, currency: 'INR' }));
    await expect(
      createRazorpayOrder({ keyId: 'k', keySecret: 's' }, { amountMinor: 500_000, currency: 'INR', bookingId: 'b1' }, wrong as unknown as typeof fetch),
    ).rejects.toThrow(/does not match/);
    const failing = vi.fn(async () => new Response('nope', { status: 401 }));
    await expect(
      createRazorpayOrder({ keyId: 'k', keySecret: 's' }, { amountMinor: 1, currency: 'INR', bookingId: 'b1' }, failing as unknown as typeof fetch),
    ).rejects.toThrow(/401/);
  });
});

describe('booking emails', () => {
  const data: BookingEmailData = {
    bookingId: 'ad456202-49bf-4f2d-9a3b-84df56b10aca',
    bookingUrl: 'https://trekkerz.example/account/bookings/ad456202',
    trekName: 'Kedarkantha <script>',
    operatorName: 'Ridgeline & Co',
    operatorEmail: 'ops@example.com',
    startDate: '2026-12-26',
    endDate: '2026-12-31',
    trekkers: ['Asha', 'Vikram'],
    contactName: 'Asha',
    contactEmail: 'asha@example.com',
    contactPhone: '+91 90000 00000',
    totalMinor: 2_500_000,
    paidMinor: 500_000,
    currency: 'INR',
    cancellationPolicy: null,
  };

  it('escapes user content in HTML and includes the balance and reference', () => {
    const email = bookingConfirmationEmail(data);
    expect(email.html).toContain('Kedarkantha &lt;script&gt;');
    expect(email.html).not.toContain('<script>');
    expect(email.text).toContain('AD456202');
    expect(email.text).toMatch(/Pay the operator: ₹20,000/);
    expect(email.replyTo).toBe('ops@example.com');
    expect(escapeHtml(`"'&`)).toBe('&quot;&#39;&amp;');
  });

  it('gives the operator the trekker contact details', () => {
    const email = operatorBookingEmail(data);
    expect(email.subject).toBe('New booking: Kedarkantha <script>');
    expect(email.text).toContain('asha@example.com');
    expect(email.replyTo).toBe('asha@example.com');
  });
});

describe('booking form validation', () => {
  const form = (overrides: Record<string, string> = {}) => {
    const data = new FormData();
    const base: Record<string, string> = {
      batchId: 'ad456202-49bf-4f2d-9a3b-84df56b10aca',
      trekkersCount: '2',
      paymentMode: 'deposit',
      contactName: 'Asha Rao',
      contactPhone: '+91 98765 43210',
      emergencyName: 'Ravi Rao',
      emergencyPhone: '+91 91234 56789',
      acceptTerms: 'on',
      'trekker-0-name': 'Asha Rao',
      'trekker-0-age': '31',
      'trekker-1-name': 'Vikram Sen',
      'trekker-1-age': '29',
      ...overrides,
    };
    for (const [k, v] of Object.entries(base)) data.set(k, v);
    return bookingFromForm(data);
  };

  it('accepts a complete booking and reads one row per trekker', () => {
    const parsed = bookingSchema.parse(form());
    expect(parsed.trekkers).toEqual([
      { name: 'Asha Rao', age: 31 },
      { name: 'Vikram Sen', age: 29 },
    ]);
  });

  it('maps errors to the matching inputs', () => {
    const result = bookingSchema.safeParse(form({ 'trekker-1-name': 'V', 'trekker-0-age': '2', acceptTerms: '' }));
    const errors = bookingFieldErrors(result.error!.issues);
    expect(Object.keys(errors).sort()).toEqual(['acceptTerms', 'trekker-0-age', 'trekker-1-name']);
    // Cross-field checks run once the fields themselves are valid.
    const samePhone = bookingSchema.safeParse(form({ emergencyPhone: '+91 98765 43210' }));
    expect(Object.keys(bookingFieldErrors(samePhone.error!.issues))).toEqual(['emergencyPhone']);
    expect(bookingSchema.safeParse(form({ contactPhone: '123' })).success).toBe(false);
    expect(bookingSchema.safeParse(form({ paymentMode: 'free' })).success).toBe(false);
  });
});
