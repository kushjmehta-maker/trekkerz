import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://api.razorpay.com/v1';

export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

function hmacHex(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

/** Constant-time comparison of two hex signatures. */
export function signaturesMatch(expectedHex: string, receivedHex: string): boolean {
  if (!/^[0-9a-f]+$/i.test(receivedHex) || receivedHex.length !== expectedHex.length) return false;
  return timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(receivedHex, 'hex'));
}

/** Checkout success handler signature: HMAC-SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string, keySecret: string): boolean {
  return signaturesMatch(hmacHex(keySecret, `${orderId}|${paymentId}`), signature);
}

/** Webhook signature: HMAC-SHA256 of the raw request body with the webhook secret. */
export function verifyWebhookSignature(rawBody: string, signature: string, webhookSecret: string): boolean {
  return signaturesMatch(hmacHex(webhookSecret, rawBody), signature);
}

/** Creates an order for the amount due now. Receipt is the booking id, so orders are traceable. */
export async function createRazorpayOrder(
  credentials: RazorpayCredentials,
  input: { amountMinor: number; currency: string; bookingId: string },
  fetchImpl: typeof fetch = fetch,
): Promise<RazorpayOrder> {
  const response = await fetchImpl(`${API}/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: input.amountMinor,
      currency: input.currency,
      receipt: input.bookingId,
      notes: { booking_id: input.bookingId },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Razorpay order failed with status ${response.status}`);
  }
  const order = (await response.json()) as RazorpayOrder;
  if (order.amount !== input.amountMinor || order.currency !== input.currency) {
    throw new Error('Razorpay order does not match the booking amount');
  }
  return order;
}

export interface RazorpayWebhookEvent {
  event: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string; status?: string } };
    order?: { entity?: { id?: string; amount?: number; amount_paid?: number; currency?: string; status?: string } };
  };
}

/** The order and payment a webhook event confirms, or null when the event is not a successful payment. */
export function paidOrderFromWebhook(event: RazorpayWebhookEvent): { orderId: string; paymentId: string } | null {
  const payment = event.payload?.payment?.entity;
  if ((event.event === 'payment.captured' || event.event === 'order.paid') && payment?.order_id && payment.id) {
    if (event.event === 'payment.captured' && payment.status && payment.status !== 'captured') return null;
    return { orderId: payment.order_id, paymentId: payment.id };
  }
  return null;
}
