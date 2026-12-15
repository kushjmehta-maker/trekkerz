/** A map point as latitude and longitude in decimal degrees. */
export interface LatLon {
  lat: number;
  lon: number;
}

/**
 * Reads a PostGIS point as PostgREST returns it: hex EWKB (`0101000020E6100000…`), or GeoJSON.
 * Returns null for anything else.
 */
export function parsePoint(value: unknown): LatLon | null {
  if (value && typeof value === 'object' && 'coordinates' in value) {
    const [lon, lat] = (value as { coordinates: unknown[] }).coordinates;
    return typeof lat === 'number' && typeof lon === 'number' ? { lat, lon } : null;
  }
  if (typeof value !== 'string' || !/^[0-9a-fA-F]+$/.test(value) || value.length % 2 !== 0) return null;

  const bytes = new Uint8Array(value.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  const view = new DataView(bytes.buffer);
  if (bytes.length < 21) return null;
  const little = bytes[0] === 1;
  const type = view.getUint32(1, little);
  const hasSrid = (type & 0x20000000) !== 0;
  if ((type & 0xff) !== 1) return null;
  const offset = 5 + (hasSrid ? 4 : 0);
  if (bytes.length < offset + 16) return null;
  const lon = view.getFloat64(offset, little);
  const lat = view.getFloat64(offset + 8, little);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

/** EWKT that PostGIS accepts for a geography(Point, 4326) column. */
export function pointEwkt({ lat, lon }: LatLon): string {
  return `SRID=4326;POINT(${lon} ${lat})`;
}
