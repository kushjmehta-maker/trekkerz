import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { bookingConfirmationEmail, operatorBookingEmail, type BookingEmailData } from '@/lib/email/templates';
import { sendEmail } from '@/lib/email/send';
import { siteUrl } from '@/lib/env';
import type { Database } from '@/lib/supabase/database.types';

/** Loads what the confirmation emails need, with whichever client may read the booking. */
async function loadBooking(client: SupabaseClient<Database>, bookingId: string): Promise<BookingEmailData | null> {
  const { data } = await client
    .from('bookings')
    .select(
      `id, trekker_details, amount_minor, payable_now_minor, currency, contact_name, contact_email, contact_phone,
       batches(start_date, end_date, treks(name), operators(name, contact_email, operator_safety(cancellation_policy)))`,
    )
    .eq('id', bookingId)
    .maybeSingle();
  const batch = data?.batches;
  if (!data || !batch?.treks || !batch.operators) return null;
  const trekkers = Array.isArray(data.trekker_details)
    ? data.trekker_details.map((d) => (d && typeof d === 'object' && 'name' in d ? String(d.name) : '')).filter(Boolean)
    : [];
  return {
    bookingId: data.id,
    bookingUrl: `${siteUrl()}/account/bookings/${data.id}`,
    trekName: batch.treks.name,
    operatorName: batch.operators.name,
    operatorEmail: batch.operators.contact_email,
    startDate: batch.start_date,
    endDate: batch.end_date,
    trekkers,
    contactName: data.contact_name,
    contactEmail: data.contact_email,
    contactPhone: data.contact_phone,
    totalMinor: data.amount_minor,
    paidMinor: data.payable_now_minor,
    currency: data.currency,
    cancellationPolicy: batch.operators.operator_safety?.cancellation_policy ?? null,
  };
}

/** Confirmation to the trekker and a heads-up to the operator. Call once, after the booking is paid. */
export async function sendBookingEmails(client: SupabaseClient<Database>, bookingId: string): Promise<void> {
  const data = await loadBooking(client, bookingId);
  if (!data) {
    console.error('Booking emails skipped: booking not readable', { bookingId });
    return;
  }
  const jobs: Promise<boolean>[] = [];
  if (data.contactEmail) jobs.push(sendEmail({ to: data.contactEmail, ...bookingConfirmationEmail(data) }));
  if (data.operatorEmail) jobs.push(sendEmail({ to: data.operatorEmail, ...operatorBookingEmail(data) }));
  await Promise.all(jobs);
}
