import { gpx as gpxToGeoJson } from '@tmcw/togeojson';
import { haversineKm, simplifyLine } from '@/lib/treks/profile';
import type { Position } from '@/lib/treks/types';

export const GPX_MAX_BYTES = 5 * 1024 * 1024;
/** Points kept in the stored GeoJSON; the raw file stays in storage at full resolution. */
export const GPX_STORED_MAX_POINTS = 5000;
/** An uploaded track must pass within this distance of the trek's start point. */
export const GPX_MAX_START_DISTANCE_KM = 50;

export class GpxError extends Error {}

export interface ParsedGpx {
  name: string | null;
  coords: Position[];
  pointCount: number;
}

type DomParserCtor = new () => { parseFromString(source: string, mimeType: 'application/xml' | 'text/xml'): unknown };

const validPosition = (p: Position) =>
  p.length >= 2 && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90 && (p[2] == null || (p[2] > -500 && p[2] < 9000));

/**
 * Parse GPX text into one line of [lng, lat, ele?] positions (tracks and routes, in file order).
 * The DOM parser is injected: the browser passes window.DOMParser, the server passes @xmldom/xmldom.
 */
export function parseGpx(xml: string, DOMParser: DomParserCtor): ParsedGpx {
  if (!/<gpx[\s>]/i.test(xml)) throw new GpxError('This is not a GPX file.');

  let collection: ReturnType<typeof gpxToGeoJson>;
  try {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    collection = gpxToGeoJson(doc as Parameters<typeof gpxToGeoJson>[0]);
  } catch {
    throw new GpxError('The GPX file could not be read.');
  }

  const coords: Position[] = [];
  let name: string | null = null;
  for (const feature of collection.features) {
    const geometry = feature.geometry;
    if (!geometry) continue;
    if (geometry.type === 'LineString') coords.push(...(geometry.coordinates as Position[]));
    else if (geometry.type === 'MultiLineString') coords.push(...(geometry.coordinates as Position[][]).flat());
    else continue;
    name ??= typeof feature.properties?.name === 'string' ? feature.properties.name.slice(0, 120) : null;
  }

  if (coords.length < 2) throw new GpxError('The GPX file has no track or route with at least two points.');
  if (!coords.every(validPosition)) throw new GpxError('The GPX file contains invalid coordinates.');
  return { name, coords, pointCount: coords.length };
}

/** Shortest distance (km) from a point to any point on the line. */
export function distanceToLineKm(point: [number, number], coords: Position[]): number {
  let best = Infinity;
  for (const c of coords) best = Math.min(best, haversineKm(point, c));
  return best;
}

export function toStoredGeoJson(parsed: ParsedGpx) {
  const coordinates = simplifyLine(parsed.coords, GPX_STORED_MAX_POINTS).map((c) =>
    c.length > 2 && c[2] != null
      ? [round(c[0], 6), round(c[1], 6), Math.round(c[2])]
      : [round(c[0], 6), round(c[1], 6)],
  );
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: { name: parsed.name, sourcePoints: parsed.pointCount },
        geometry: { type: 'LineString' as const, coordinates },
      },
    ],
  };
}

function round(value: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}
