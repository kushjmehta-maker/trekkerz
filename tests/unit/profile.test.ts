import { describe, expect, it } from 'vitest';
import {
  ascentDescent,
  coordsFromGeoJson,
  haversineKm,
  lineBounds,
  profileFromDays,
  profileFromTrack,
  simplifyLine,
} from '@/lib/treks/profile';

describe('haversineKm', () => {
  it('measures one degree of latitude as about 111 km', () => {
    expect(haversineKm([78, 30], [78, 31])).toBeCloseTo(111.2, 0);
  });
});

describe('ascentDescent', () => {
  it('ignores GPS jitter below the threshold', () => {
    expect(ascentDescent([1000, 1002, 999, 1001, 1003])).toEqual({ ascentM: 0, descentM: 0 });
  });

  it('totals real climbs and descents', () => {
    expect(ascentDescent([1000, 1100, 1050, 1300, 1000])).toEqual({ ascentM: 350, descentM: 350 });
  });
});

describe('simplifyLine', () => {
  it('caps the point count but keeps the start, end and summit', () => {
    const line = Array.from({ length: 1000 }, (_, i) => [78 + i / 1000, 31, i === 637 ? 5000 : 3000]);
    const simple = simplifyLine(line, 50);
    expect(simple.length).toBeLessThanOrEqual(50);
    expect(simple[0]).toBe(line[0]);
    expect(simple.at(-1)).toBe(line.at(-1));
    expect(simple).toContain(line[637]);
  });

  it('returns short lines unchanged', () => {
    const line = [[1, 2], [3, 4]];
    expect(simplifyLine(line, 50)).toBe(line);
  });
});

describe('profileFromTrack', () => {
  it('builds a distance/elevation profile with summary stats', () => {
    const profile = profileFromTrack([
      [78, 31, 2000],
      [78, 31.01, 2500],
      [78, 31.02, 3000],
      [78, 31.03, 2600],
    ]);
    expect(profile).toMatchObject({ kind: 'track', startEle: 2000, minEle: 2000, maxEle: 3000, ascentM: 1000, descentM: 400 });
    expect(profile!.distanceKm).toBeCloseTo(3.3, 1);
    expect(profile!.points.at(-1)!.x).toBeCloseTo(3.34, 1);
  });

  it('returns null without elevation data', () => {
    expect(profileFromTrack([[78, 31], [78, 31.1]])).toBeNull();
  });
});

describe('profileFromDays', () => {
  const day = (dayNumber: number, startAltM: number, endAltM: number, distanceKm = 5) => ({
    dayNumber, title: '', description: null, distanceKm, startAltM, endAltM,
  });

  it('plots overnight altitudes starting from the first day start', () => {
    const profile = profileFromDays([day(2, 2800, 3400), day(1, 1900, 2800), day(3, 3400, 3100)]);
    expect(profile?.points).toEqual([
      { x: 0, ele: 1900 },
      { x: 1, ele: 2800 },
      { x: 2, ele: 3400 },
      { x: 3, ele: 3100 },
    ]);
    expect(profile).toMatchObject({ kind: 'days', maxEle: 3400, distanceKm: 15 });
  });

  it('returns null when altitudes are missing', () => {
    expect(profileFromDays([{ ...day(1, 1900, 2800), endAltM: null }])).toBeNull();
    expect(profileFromDays([])).toBeNull();
  });
});

describe('geometry helpers', () => {
  it('extracts coordinates from features and multi-lines, skipping junk', () => {
    const coords = coordsFromGeoJson({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'LineString', coordinates: [[1, 2, 3], ['x', 2]] } },
        { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: [[[4, 5]], [[6, 7]]] } },
      ],
    });
    expect(coords).toEqual([[1, 2, 3], [4, 5], [6, 7]]);
    expect(coordsFromGeoJson(null)).toEqual([]);
  });

  it('computes bounds', () => {
    expect(lineBounds([[78.1, 31.2], [78.3, 31.0]])).toEqual([[78.1, 31.0], [78.3, 31.2]]);
    expect(lineBounds([])).toBeNull();
  });
});
