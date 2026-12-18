import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { bookingMethodOptions, departureCta, operatorBookingHref, type BookingMethod } from '@/lib/booking/cta';
import type { PublicBatch } from '@/lib/data/operators';

// The report button pulls in server actions; it is not part of the departure list.
vi.mock('@/components/common/report-button', () => ({ ReportButton: () => null }));

const { BatchList } = await import('@/components/operators/operator-parts');

const batch: PublicBatch = {
  id: 'b1',
  operatorId: 'o1',
  trekId: 't1',
  trekSlug: 'kedarkantha',
  trekName: 'Kedarkantha',
  startDate: '2027-01-10',
  endDate: '2027-01-15',
  price: { amountMinor: 1_200_000, currency: 'INR' },
  seatsLeft: 4,
  seatsTotal: 12,
  status: 'open',
  bookingUrl: null,
};

function render(props: { verified: boolean; onlineBooking: boolean; method?: BookingMethod; batches?: PublicBatch[] }) {
  const { method = 'trekkerz', ...rest } = props;
  return renderToStaticMarkup(
    <BatchList
      batches={props.batches ?? [batch]}
      operatorId="o1"
      operatorName="Ridgeline"
      bookingMethod={method}
      contactHref="/operators/ridgeline#contact"
      showTrek={false}
      {...rest}
    />,
  );
}

describe('departureCta', () => {
  it("follows the operator's choice, and books on Trekkerz only with payments on and a verified operator", () => {
    const cta = (method: BookingMethod, onlineBooking: boolean, verified = true) => departureCta({ open: true, verified, onlineBooking, method });
    expect(cta('website', false)).toBe('website');
    expect(cta('website', true, false)).toBe('website');
    expect(cta('contact', true)).toBe('contact');
    expect(cta('trekkerz', true)).toBe('book');
    expect(cta('trekkerz', true, false)).toBe('soon');
    expect(cta('trekkerz', false)).toBe('contact');
    expect(departureCta({ open: false, verified: true, onlineBooking: true, method: 'website' })).toBe('none');
  });

  it('offers Trekkerz bookings as a choice only while payments are on (or already chosen)', () => {
    expect(bookingMethodOptions(false, 'contact')).toEqual(['website', 'contact']);
    expect(bookingMethodOptions(false, 'trekkerz')).toContain('trekkerz');
    expect(bookingMethodOptions(true, 'website')).toContain('trekkerz');
  });

  it('builds the tracked link to the operator website', () => {
    expect(operatorBookingHref('o1')).toBe('/api/go/o1');
    expect(operatorBookingHref('o1', 'b1')).toBe('/api/go/o1?batch=b1');
  });
});

describe('BatchList departure buttons', () => {
  it("sends trekkers to the operator's own website when it books there, without seat counts", () => {
    const html = render({ verified: false, onlineBooking: false, method: 'website' });
    expect(html).toContain('href="/api/go/o1?batch=b1"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('aria-label="Book on website: Kedarkantha with Ridgeline, starting 10 Jan 2027 (opens in a new tab)"');
    expect(html).toContain('check availability on their website');
    expect(html).not.toContain('seats left');
    expect(html).not.toContain('/book/');
  });

  it('offers "Contact operator" for operators booked by contact, even with payments on', () => {
    const html = render({ verified: true, onlineBooking: true, method: 'contact' });
    expect(html).toContain('Contact operator');
    expect(html).not.toContain('/book/');
  });

  it('offers "Contact operator" instead of booking while online booking is off, even for unverified operators', () => {
    const html = render({ verified: false, onlineBooking: false });
    expect(html).toContain('href="/operators/ridgeline#contact"');
    expect(html).toContain('Contact operator');
    // The accessible name starts with the visible text (WCAG 2.5.3 label in name).
    expect(html).toContain('aria-label="Contact operator Ridgeline about Kedarkantha, starting 10 Jan 2027"');
    expect(html).not.toContain('/book/');
  });

  it('links verified operators to booking when online booking is on', () => {
    const html = render({ verified: true, onlineBooking: true });
    expect(html).toContain('href="/book/b1"');
    expect(html).not.toContain('Contact operator');
  });

  it('keeps unverified operators unbookable when online booking is on', () => {
    const html = render({ verified: false, onlineBooking: true });
    expect(html).toContain('Bookings open after verification');
    expect(html).not.toContain('/book/');
  });

  it('shows no button for a full departure', () => {
    const html = render({ verified: true, onlineBooking: false, batches: [{ ...batch, seatsLeft: 0 }] });
    expect(html).toContain('Full');
    expect(html).not.toContain('Contact operator');
  });
});
