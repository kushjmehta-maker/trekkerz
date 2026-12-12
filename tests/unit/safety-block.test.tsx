import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SafetyBlock, type SafetyBlockProps } from '@/components/treks/safety-block';

const props: SafetyBlockProps = {
  maxAltitudeM: 3810,
  safetyNotes: null,
  regionName: 'Uttarakhand',
  emergency: { numbers: [{ label: 'National emergency', number: '112' }], note: 'Verify numbers.' },
  medicalHelpText: 'Primary health centre at Mori.',
  networkText: null,
  updatedAt: '2026-12-01T10:00:00Z',
};

describe('SafetyBlock', () => {
  it('always shows altitude advice, emergency numbers, medical help and the conditions disclaimer', () => {
    const html = renderToStaticMarkup(<SafetyBlock {...props} />);
    expect(html).toContain('Altitude sickness (AMS)');
    expect(html).toContain('3,810 m');
    expect(html).toContain('href="tel:112"');
    expect(html).toContain('Primary health centre at Mori.');
    expect(html).toContain('Conditions change quickly');
    expect(html).toContain('1 Dec 2026');
  });

  it('says "Not provided yet" rather than hiding missing medical or network details', () => {
    const html = renderToStaticMarkup(<SafetyBlock {...props} medicalHelpText={null} />);
    expect(html.match(/Not provided yet\./g)).toHaveLength(2);
  });

  it('includes trek-specific notes when present and uses general advice for low treks', () => {
    const html = renderToStaticMarkup(<SafetyBlock {...props} maxAltitudeM={2200} safetyNotes="Cross streams early." />);
    expect(html).toContain('Cross streams early.');
    expect(html).not.toContain('Altitude sickness (AMS)');
    expect(html).toContain('Mountain weather changes fast');
  });
});
