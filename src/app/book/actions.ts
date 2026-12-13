'use server';

import { refresh, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { sendBookingEmails } from '@/lib/booking/notify';
import { isHoldActive } from '@/lib/booking/pricing';
import { databaseMessage } from '@/lib/data/errors';
import { tags } from '@/lib/data/tags';
import { t } from '@/lib/i18n';
import { paymentSetup } from '@/lib/payments/config';
import { createRazorpayOrder, verifyPaymentSignature } from '@/lib/payments/razorpay';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { bookingFieldErrors, bookingFromForm, bookingSchema, type BookingFormValues } from '@/lib/validation/booking';

export type BookingFormState = {
  status: 'idle' | 'error';
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: BookingFormValues;
};

export async function startBooking(_prev: BookingFormState, formData: FormData): Promise<BookingFormState> {
  const values = bookingFromForm(formData);
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: t('booking.signInNote'), values };
  if (paymentSetup().provider === 'none') return { status: 'error', message: t('booking.paymentsOff'), values };

  const parsed = bookingSchema.safeParse(values);
  if (!parsed.success) return { status: 'error', fieldErrors: bookingFieldErrors(parsed.error.issues), values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_booking', {
    p_batch_id: parsed.data.batchId,
    p_trekkers_count: parsed.data.trekkersCount,
    p_trekker_details: parsed.data.trekkers,
    p_payment_mode: parsed.data.paymentMode,
    p_contact_name: parsed.data.contactName,
    p_contact_phone: parsed.data.contactPhone,
    p_emergency_name: parsed.data.emergencyName,
    p_emergency_phone: parsed.data.emergencyPhone,
  });
  if (error) {
    console.error('create_booking failed', { code: error.code });
    return { status: 'error', message: databaseMessage(error, t('booking.failed')), values };
  }
  updateTag(tags.batches);
  redirect(`/account/bookings/${(data as { id: string }).id}`);
}

export type PaymentStart =
  | { status: 'razorpay'; keyId: string; orderId: string; amountMinor: number; currency: string; name: string; description: string; email: string; contact: string }
  | { status: 'mock' }
  | { status: 'error'; message: string };

async function ownPendingBooking(bookingId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from('bookings')
    .select('id, payment_status, hold_expires_at, payable_now_minor, currency, provider_order_id, contact_email, contact_phone, batches(treks(name), operators(name))')
    .eq('id', bookingId)
    .eq('user_id', user.id)
    .maybeSingle();
  return data;
}

/** Creates (or reuses) the provider order for a held booking and returns what Checkout needs. */
export async function startPayment(bookingId: string): Promise<PaymentStart> {
  const booking = await ownPendingBooking(bookingId);
  if (!booking || booking.payment_status !== 'pending' || !isHoldActive(booking.hold_expires_at, new Date())) {
    return { status: 'error', message: t('bookings.holdExpired') };
  }

  const setup = paymentSetup();
  if (setup.provider === 'mock') return { status: 'mock' };
  if (setup.provider === 'none') return { status: 'error', message: t('booking.paymentsOff') };

  const admin = createAdminClient();
  if (!admin) {
    console.error('SUPABASE_SECRET_KEY is required to take Razorpay payments');
    return { status: 'error', message: t('bookings.paymentError') };
  }
  let orderId = booking.provider_order_id;
  try {
    if (!orderId) {
      const order = await createRazorpayOrder(setup, {
        amountMinor: booking.payable_now_minor,
        currency: booking.currency,
        bookingId: booking.id,
      });
      const { error } = await admin.rpc('attach_payment_order', { p_booking_id: booking.id, p_provider: 'razorpay', p_order_id: order.id });
      if (error) throw new Error(`attach_payment_order failed: ${error.code}`);
      orderId = order.id;
    }
  } catch (error) {
    console.error('Starting Razorpay payment failed', { message: error instanceof Error ? error.message : String(error) });
    return { status: 'error', message: t('bookings.paymentError') };
  }

  return {
    status: 'razorpay',
    keyId: setup.keyId,
    orderId,
    amountMinor: booking.payable_now_minor,
    currency: booking.currency,
    name: t('app.name'),
    description: `${booking.batches?.treks?.name ?? ''} · ${booking.batches?.operators?.name ?? ''}`,
    email: booking.contact_email ?? '',
    contact: booking.contact_phone ?? '',
  };
}

export type PaymentResult = { status: 'paid' } | { status: 'error'; message: string };

/** Razorpay Checkout success handler: verify the signature on the server, then confirm. */
export async function confirmRazorpayPayment(
  bookingId: string,
  response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
): Promise<PaymentResult> {
  const setup = paymentSetup();
  const admin = createAdminClient();
  const booking = await ownPendingBooking(bookingId);
  if (setup.provider !== 'razorpay' || !admin || !booking) return { status: 'error', message: t('bookings.paymentError') };
  if (booking.provider_order_id !== response.razorpay_order_id) return { status: 'error', message: t('bookings.paymentError') };
  if (!verifyPaymentSignature(response.razorpay_order_id, response.razorpay_payment_id, response.razorpay_signature, setup.keySecret)) {
    console.error('Razorpay signature mismatch', { bookingId });
    return { status: 'error', message: t('bookings.paymentError') };
  }

  const { data: confirmed, error } = await admin.rpc('confirm_booking_payment', {
    p_order_id: response.razorpay_order_id,
    p_payment_id: response.razorpay_payment_id,
  });
  if (error) {
    console.error('confirm_booking_payment failed', { code: error.code });
    return { status: 'error', message: t('bookings.paymentError') };
  }
  // Null means the webhook confirmed it first and already sent the emails.
  if (confirmed) await sendBookingEmails(admin, confirmed);
  updateTag(tags.batches);
  refresh();
  return { status: 'paid' };
}

/** Development stand-in for Checkout. The database refuses unless the seed enabled test payments. */
export async function confirmMockPayment(bookingId: string): Promise<PaymentResult> {
  if (paymentSetup().provider !== 'mock') return { status: 'error', message: t('bookings.paymentError') };
  const supabase = await createClient();
  const { data: confirmed, error } = await supabase.rpc('confirm_mock_payment', { p_booking_id: bookingId });
  if (error) return { status: 'error', message: databaseMessage(error, t('bookings.paymentError')) };
  if (confirmed) await sendBookingEmails(supabase, confirmed);
  updateTag(tags.batches);
  refresh();
  return { status: 'paid' };
}

export async function cancelBooking(formData: FormData): Promise<void> {
  const bookingId = formData.get('bookingId');
  if (typeof bookingId !== 'string') return;
  const supabase = await createClient();
  const { error } = await supabase.rpc('cancel_pending_booking', { p_booking_id: bookingId });
  if (error) console.error('cancel_pending_booking failed', { code: error.code });
  updateTag(tags.batches);
  refresh();
}
