import type { DayInput, TrekContent } from '@/lib/validation/trek-content';

/** Trek columns an edit may change. Must match the whitelist in public.review_revision(). */
export type EditableTrekColumns = {
  summary: string;
  difficulty: number;
  max_altitude_m: number | null;
  distance_km: number | null;
  best_months: number[];
  start_point_name: string | null;
  permits_text: string | null;
  access_text: string | null;
  medical_help_text: string | null;
  network_text: string | null;
  safety_notes: string | null;
};

export type EditableColumn = keyof EditableTrekColumns;

export type RevisionDay = {
  day_number: number;
  title: string;
  distance_km: number | null;
  start_alt_m: number | null;
  end_alt_m: number | null;
  description: string | null;
};

export type RevisionDiff = {
  fields: Partial<EditableTrekColumns>;
  days?: RevisionDay[];
};

export function contentToColumns(content: TrekContent): EditableTrekColumns {
  return {
    summary: content.summary,
    difficulty: content.difficulty,
    max_altitude_m: content.maxAltitudeM,
    distance_km: content.distanceKm,
    best_months: content.bestMonths,
    start_point_name: content.startPointName,
    permits_text: content.permitsText,
    access_text: content.accessText,
    medical_help_text: content.medicalHelpText,
    network_text: content.networkText,
    safety_notes: content.safetyNotes,
  };
}

export function daysToRows(days: DayInput[]): RevisionDay[] {
  return days.map((d, i) => ({
    day_number: i + 1,
    title: d.title,
    distance_km: d.distanceKm,
    start_alt_m: d.startAltM,
    end_alt_m: d.endAltM,
    description: d.description,
  }));
}

const same = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => same(v, b[i]));
  }
  if (typeof a === 'number' || typeof b === 'number') return a != null && b != null && Number(a) === Number(b);
  return (a ?? null) === (b ?? null);
};

/** Only the columns that differ from the current trek, plus the itinerary if any day changed. */
export function buildRevisionDiff(
  current: EditableTrekColumns,
  currentDays: RevisionDay[],
  proposed: EditableTrekColumns,
  proposedDays: RevisionDay[],
): RevisionDiff {
  const fields: Partial<EditableTrekColumns> = {};
  const sortedMonths = (months: number[]) => [...months].sort((a, b) => a - b);
  for (const key of Object.keys(proposed) as EditableColumn[]) {
    const changed =
      key === 'best_months'
        ? !same(sortedMonths(current.best_months), sortedMonths(proposed.best_months))
        : !same(current[key], proposed[key]);
    if (changed) (fields as Record<string, unknown>)[key] = proposed[key];
  }
  const daysChanged =
    currentDays.length !== proposedDays.length ||
    proposedDays.some((day, i) => {
      const old = currentDays[i];
      return (Object.keys(day) as Array<keyof RevisionDay>).some((k) => !same(old?.[k], day[k]));
    });
  return daysChanged ? { fields, days: proposedDays } : { fields };
}

export function isEmptyDiff(diff: RevisionDiff): boolean {
  return Object.keys(diff.fields).length === 0 && !diff.days;
}
