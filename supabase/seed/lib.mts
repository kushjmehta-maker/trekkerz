import { createHash } from 'node:crypto';

/** Deterministic UUID (v4 layout) so re-running the seed updates rows instead of duplicating them. */
export function seedId(name: string): string {
  const hex = createHash('sha1').update(`trekkerz-seed:${name}`).digest('hex');
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export type SqlValue = string | number | boolean | null | undefined | SqlRaw;

export class SqlRaw {
  readonly sql: string;
  constructor(sql: string) {
    this.sql = sql;
  }
}

export const raw = (sql: string) => new SqlRaw(sql);

/** Render a JS value as a Postgres literal. Strings use standard_conforming_strings quoting. */
export function lit(value: SqlValue): string {
  if (value === null || value === undefined) return 'null';
  if (value instanceof SqlRaw) return value.sql;
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`Cannot render non-finite number: ${value}`);
    return String(value);
  }
  return `'${value.replace(/'/g, "''")}'`;
}

export const json = (value: unknown) => raw(`${lit(JSON.stringify(value))}::jsonb`);

export const smallintArray = (values: number[]) =>
  raw(values.length ? `array[${values.map((v) => lit(v)).join(',')}]::smallint[]` : `'{}'::smallint[]`);

export const point = (lat: number, lon: number) =>
  raw(`extensions.st_geogfromtext('SRID=4326;POINT(${lon} ${lat})')`);

export const lineString = (coords: Array<[lat: number, lon: number]>) =>
  raw(`extensions.st_geogfromtext('SRID=4326;LINESTRING(${coords.map(([lat, lon]) => `${lon} ${lat}`).join(', ')})')`);

/** INSERT ... ON CONFLICT (...) DO UPDATE for a list of rows with identical keys. */
export function upsert(table: string, rows: Array<Record<string, SqlValue>>, conflict: string): string {
  if (rows.length === 0) return '';
  const columns = Object.keys(rows[0]);
  const values = rows.map((row) => `(${columns.map((c) => lit(row[c])).join(', ')})`).join(',\n    ');
  const conflictColumns = conflict.split(',').map((c) => c.trim());
  const updates = columns
    .filter((c) => !conflictColumns.includes(c))
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');
  const action = updates ? `do update set ${updates}` : 'do nothing';
  return `insert into ${table} (${columns.join(', ')}) values\n    ${values}\n  on conflict (${conflict}) ${action};`;
}

export function insert(table: string, rows: Array<Record<string, SqlValue>>, onConflict = ''): string {
  if (rows.length === 0) return '';
  const columns = Object.keys(rows[0]);
  const values = rows.map((row) => `(${columns.map((c) => lit(row[c])).join(', ')})`).join(',\n    ');
  return `insert into ${table} (${columns.join(', ')}) values\n    ${values}${onConflict ? `\n  ${onConflict}` : ''};`;
}

/** ISO date (YYYY-MM-DD) for `base` plus `days`. */
export function addDays(base: Date, days: number): string {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days));
  return d.toISOString().slice(0, 10);
}

/** Next occurrence of month/day strictly after `base` (month is 1-12). */
export function nextOccurrence(base: Date, month: number, day: number): string {
  let year = base.getUTCFullYear();
  let candidate = Date.UTC(year, month - 1, day);
  if (candidate <= base.getTime()) {
    year += 1;
    candidate = Date.UTC(year, month - 1, day);
  }
  return new Date(candidate).toISOString().slice(0, 10);
}
