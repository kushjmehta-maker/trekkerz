export type DepartureCta = 'book' | 'contact' | 'soon' | 'none';

/**
 * What a departure offers. While online booking is off, trekkers contact the operator directly;
 * otherwise only verified operators take bookings.
 */
export function departureCta({ open, verified, onlineBooking }: { open: boolean; verified: boolean; onlineBooking: boolean }): DepartureCta {
  if (!open) return 'none';
  if (!onlineBooking) return 'contact';
  return verified ? 'book' : 'soon';
}
