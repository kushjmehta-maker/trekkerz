import { revalidateTag } from 'next/cache';
import { sendBookingEmails } from '@/lib/booking/notify';
import { tags } from '@/lib/data/tags';
import { webhookSecret } from '@/lib/payments/config';
import { paidOrderFromWebhook, verifyWebhookSignature, type RazorpayWebhookEvent } from '@/lib/payments/razorpay';
import { createAdminClient } from '@/lib/supabase/admin';

const MAX_BODY_BYTES = 256 * 1024;

/**
 * Razorpay webhook (payment.captured / order.paid). It confirms bookings even if the trekker closed
 * the tab before Checkout returned. Confirmation is idempotent, so retries and the browser
 * callback racing this are both safe.
 */
export async function POST(request: Request) {
  const secret = webhookSecret();
  const admin = createAdminClient();
  if (!secret || !admin) return new Response('Payments are not configured', { status: 503 });

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) return new Response('Payload too large', { status: 413 });
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  if (!verifyWebhookSignature(rawBody, signature, secret)) return new Response('Invalid signature', { status: 400 });

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayWebhookEvent;
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const paid = paidOrderFromWebhook(event);
  if (!paid) return Response.json({ ok: true, ignored: event.event });

  const { data: confirmed, error } = await admin.rpc('confirm_booking_payment', {
    p_order_id: paid.orderId,
    p_payment_id: paid.paymentId,
  });
  if (error) {
    // Unknown orders (for example from another app on the same Razorpay account) are acknowledged.
    if (error.code === 'P0002') return Response.json({ ok: true, ignored: 'unknown order' });
    console.error('Webhook confirm failed', { code: error.code });
    return new Response('Retry later', { status: 500 });
  }
  if (confirmed) {
    await sendBookingEmails(admin, confirmed);
    // Outside a Server Action updateTag is unavailable; expire immediately so seats are accurate.
    revalidateTag(tags.batches, { expire: 0 });
  }
  return Response.json({ ok: true });
}
