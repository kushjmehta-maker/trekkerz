import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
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
};

function render(props: { verified: boolean; onlineBooking: boolean; batches?: PublicBatch[] }) {
  return renderToStaticMarkup(
    <BatchList batches={props.batches ?? [batch]} operatorName="Ridgeline" contactHref="/operators/ridgeline#contact" showTrek={false} {...props} />,
  );
}

describe('BatchList departure buttons', () => {
  it('offers "Contact operator" instead of booking while online booking is off, even for unverified operators', () => {
    const html = render({ verified: false, onlineBooking: false });
    expect(html).toContain('href="/operators/ridgeline#contact"');
    expect(html).toContain('Contact operator');
    expect(html).toContain('aria-label="Contact Ridgeline about Kedarkantha, starting 10 Jan 2027"');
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
