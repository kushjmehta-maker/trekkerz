import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import { distanceToLineKm, GpxError, parseGpx, toStoredGeoJson } from '@/lib/gpx/parse';

const gpx = (body: string) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">${body}</gpx>`;

const track = gpx(`
  <trk><name>Kedarkantha</name><trkseg>
    <trkpt lat="31.0757" lon="78.1883"><ele>1920</ele></trkpt>
    <trkpt lat="31.0610" lon="78.1790"><ele>2800</ele></trkpt>
  </trkseg><trkseg>
    <trkpt lat="31.0420" lon="78.1720"><ele>3430</ele></trkpt>
    <trkpt lat="31.0226" lon="78.1736"><ele>3810</ele></trkpt>
  </trkseg></trk>`);

describe('parseGpx', () => {
  it('reads tracks (all segments) with elevation and the track name', () => {
    const parsed = parseGpx(track, DOMParser);
    expect(parsed.name).toBe('Kedarkantha');
    expect(parsed.coords).toEqual([
      [78.1883, 31.0757, 1920],
      [78.179, 31.061, 2800],
      [78.172, 31.042, 3430],
      [78.1736, 31.0226, 3810],
    ]);
  });

  it('reads routes too', () => {
    const parsed = parseGpx(gpx('<rte><rtept lat="31" lon="78"/><rtept lat="31.1" lon="78.1"/></rte>'), DOMParser);
    expect(parsed.pointCount).toBe(2);
  });

  it.each([
    ['non-GPX XML', '<kml></kml>'],
    ['waypoints only', gpx('<wpt lat="31" lon="78"/>')],
    ['a single point', gpx('<trk><trkseg><trkpt lat="31" lon="78"/></trkseg></trk>')],
    ['out-of-range coordinates', gpx('<trk><trkseg><trkpt lat="31" lon="78"/><trkpt lat="95" lon="78"/></trkseg></trk>')],
  ])('rejects %s', (_, xml) => {
    expect(() => parseGpx(xml, DOMParser)).toThrow(GpxError);
  });

  it('does not resolve external entities', () => {
    const xxe = `<?xml version="1.0"?><!DOCTYPE gpx [<!ENTITY x SYSTEM "file:///etc/passwd">]>
      <gpx><trk><name>&x;</name><trkseg><trkpt lat="31" lon="78"/><trkpt lat="31.1" lon="78"/></trkseg></trk></gpx>`;
    let name: string | null = null;
    try {
      name = parseGpx(xxe, DOMParser).name;
    } catch (e) {
      expect(e).toBeInstanceOf(GpxError);
    }
    expect(name ?? '').not.toContain('root:');
  });
});

describe('gpx helpers', () => {
  it('measures distance from a start point to the line', () => {
    const coords = parseGpx(track, DOMParser).coords;
    expect(distanceToLineKm([78.1883, 31.0757], coords)).toBe(0);
    expect(distanceToLineKm([77.1, 32.2], coords)).toBeGreaterThan(100);
  });

  it('stores a rounded GeoJSON line', () => {
    const stored = toStoredGeoJson({ name: null, pointCount: 2, coords: [[78.123456789, 31.1, 1000.4], [78.2, 31.2]] });
    expect(stored.features[0].geometry.coordinates).toEqual([[78.123457, 31.1, 1000], [78.2, 31.2]]);
  });
});
