// Itinerary rows as edited in forms (strings), shared by server pages and the client editor.

export type DayFormRow = {
  title: string;
  distanceKm: string;
  startAltM: string;
  endAltM: string;
  description: string;
};

export const emptyDay = (): DayFormRow => ({ title: '', distanceKm: '', startAltM: '', endAltM: '', description: '' });

const toNumber = (value: string) => (value.trim() === '' ? null : Number(value));

/** Serialised to one hidden JSON field; the server validates it with daySchema. */
export function serializeDays(days: DayFormRow[]) {
  return JSON.stringify(
    days.map((d) => ({
      title: d.title,
      distanceKm: toNumber(d.distanceKm),
      startAltM: toNumber(d.startAltM),
      endAltM: toNumber(d.endAltM),
      description: d.description,
    })),
  );
}

/** Inverse of serializeDays, for repopulating the editor after a failed submission. */
export function parseDaysJson(json: unknown): DayFormRow[] | null {
  if (typeof json !== 'string') return null;
  try {
    const rows = JSON.parse(json) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) return null;
    const text = (v: unknown) => (v == null ? '' : String(v));
    return rows.map((r) => ({
      title: text(r.title),
      distanceKm: text(r.distanceKm),
      startAltM: text(r.startAltM),
      endAltM: text(r.endAltM),
      description: text(r.description),
    }));
  } catch {
    return null;
  }
}
