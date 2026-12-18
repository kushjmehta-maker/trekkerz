import type { Database } from '@/lib/supabase/database.types';

export type BookingMethod = Database['public']['Enums']['booking_method'];
export type DepartureCta = 'book' | 'website' | 'contact' | 'soon' | 'none';

/** What operators can choose in their dashboard; `trekkerz` only while online payments are on. */
export function bookingMethodOptions(onlineBooking: boolean, current: BookingMethod): BookingMethod[] {
  return onlineBooking || current === 'trekkerz' ? ['website', 'contact', 'trekkerz'] : ['website', 'contact'];
}

/**
 * What a departure offers. Each operator chooses how trekkers book: on its own website, by
 * contacting it, or on Trekkerz. Booking on Trekkerz also needs online payments switched on, and
 * only verified operators can take those bookings; otherwise trekkers contact the operator.
 */
export function departureCta({
  open,
  verified,
  onlineBooking,
  method,
}: {
  open: boolean;
  verified: boolean;
  onlineBooking: boolean;
  method: BookingMethod;
}): DepartureCta {
  if (!open) return 'none';
  if (method === 'website') return 'website';
  if (method === 'trekkerz' && onlineBooking) return verified ? 'book' : 'soon';
  return 'contact';
}

/** The tracked link to an operator's own booking page (or a departure's page on it). */
export function operatorBookingHref(operatorId: string, batchId?: string): string {
  return batchId ? `/api/go/${operatorId}?batch=${batchId}` : `/api/go/${operatorId}`;
}
