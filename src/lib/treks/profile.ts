import type { Position, TrekDay } from './types';

const EARTH_RADIUS_KM = 6371.0088;
/** Ignore elevation changes smaller than this when totalling ascent, to filter GPS noise. */
const ASCENT_THRESHOLD_M = 5;

export interface ProfilePoint {
  /** Kilometres from the start (kind "track") or day number (kind "days"). */
  x: number;
  ele: number;
}

export interface ElevationProfile {
  kind: 'track' | 'days';
  points: ProfilePoint[];
  distanceKm: number;
  startEle: number;
  minEle: number;
  maxEle: number;
  ascentM: number;
  descentM: number;
}

export function haversineKm(a: Position, b: Position): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Total ascent and descent with a hysteresis threshold so small GPS jitter does not add up. */
export function ascentDescent(elevations: number[], threshold = ASCENT_THRESHOLD_M) {
  let ascentM = 0;
  let descentM = 0;
  if (elevations.length === 0) return { ascentM, descentM };
  let reference = elevations[0];
  for (const ele of elevations.slice(1)) {
    const delta = ele - reference;
    if (delta >= threshold) {
      ascentM += delta;
      reference = ele;
    } else if (delta <= -threshold) {
      descentM -= delta;
      reference = ele;
    }
  }
  return { ascentM: Math.round(ascentM), descentM: Math.round(descentM) };
}

/**
 * Reduce a line to at most `maxPoints` by keeping evenly spaced points, always including the first,
 * last and highest points so the summit never disappears from the map or the profile.
 */
export function simplifyLine<T extends Position>(coords: T[], maxPoints: number): T[] {
  if (coords.length <= maxPoints || maxPoints < 3) return coords;
  const keep = new Set<number>([0, coords.length - 1]);
  let highest = -1;
  coords.forEach((c, i) => {
    if (c[2] != null && (highest < 0 || c[2] > coords[highest][2]!)) highest = i;
  });
  if (highest >= 0) keep.add(highest);
  const step = (coords.length - 1) / (maxPoints - keep.size + 1);
  for (let i = step; i < coords.length - 1 && keep.size < maxPoints; i += step) {
    keep.add(Math.round(i));
  }
  return [...keep].sort((a, b) => a - b).map((i) => coords[i]);
}

/** Distance/elevation profile from a GPX track. Returns null when the track has no elevation data. */
export function profileFromTrack(coords: Position[], maxPoints = 300): ElevationProfile | null {
  const withEle = coords.filter((c) => typeof c[2] === 'number' && Number.isFinite(c[2]));
  if (withEle.length < 2) return null;

  let km = 0;
  const full = withEle.map((c, i) => {
    if (i > 0) km += haversineKm(withEle[i - 1], c);
    return { x: km, ele: c[2]! };
  });
  const elevations = full.map((p) => p.ele);
  const points = simplifyLine(
    full.map((p) => [p.x, 0, p.ele]),
    maxPoints,
  ).map(([x, , ele]) => ({ x: Math.round(x * 100) / 100, ele: Math.round(ele) }));

  return {
    kind: 'track',
    points,
    distanceKm: Math.round(km * 10) / 10,
    startEle: Math.round(elevations[0]),
    minEle: Math.round(Math.min(...elevations)),
    maxEle: Math.round(Math.max(...elevations)),
    ...ascentDescent(elevations),
  };
}

/**
 * Camp-to-camp profile from the itinerary: day 0 is the first day's start, day N is where day N ends.
 * It shows overnight altitudes only, so summits climbed and descended within a day do not appear.
 */
export function profileFromDays(days: TrekDay[]): ElevationProfile | null {
  const sorted = [...days].sort((a, b) => a.dayNumber - b.dayNumber);
  if (sorted.length === 0 || sorted.some((d) => d.endAltM == null) || sorted[0].startAltM == null) return null;

  const points: ProfilePoint[] = [
    { x: 0, ele: sorted[0].startAltM },
    ...sorted.map((d) => ({ x: d.dayNumber, ele: d.endAltM! })),
  ];
  const elevations = points.map((p) => p.ele);
  return {
    kind: 'days',
    points,
    distanceKm: Math.round(sorted.reduce((sum, d) => sum + (d.distanceKm ?? 0), 0) * 10) / 10,
    startEle: elevations[0],
    minEle: Math.min(...elevations),
    maxEle: Math.max(...elevations),
    ...ascentDescent(elevations, 1),
  };
}

/** [[minLng, minLat], [maxLng, maxLat]] for a line. */
export function lineBounds(coords: Position[]): [[number, number], [number, number]] | null {
  if (coords.length === 0) return null;
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of coords) {
    minLng = Math.min(minLng, lng);
    minLat = Math.min(minLat, lat);
    maxLng = Math.max(maxLng, lng);
    maxLat = Math.max(maxLat, lat);
  }
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

/** All line coordinates from a GeoJSON geometry, Feature or FeatureCollection (LineString or MultiLineString). */
export function coordsFromGeoJson(geojson: unknown): Position[] {
  const out: Position[] = [];
  const isPosition = (p: unknown): p is Position =>
    Array.isArray(p) && p.length >= 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n));
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const n = node as { type?: string; coordinates?: unknown; geometry?: unknown; features?: unknown };
    if (n.type === 'FeatureCollection' && Array.isArray(n.features)) n.features.forEach(visit);
    else if (n.type === 'Feature') visit(n.geometry);
    else if (n.type === 'LineString' && Array.isArray(n.coordinates)) out.push(...n.coordinates.filter(isPosition));
    else if (n.type === 'MultiLineString' && Array.isArray(n.coordinates)) {
      for (const line of n.coordinates) if (Array.isArray(line)) out.push(...line.filter(isPosition));
    }
  };
  visit(geojson);
  return out;
}
