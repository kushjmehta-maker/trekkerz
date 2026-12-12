import { t, type MessageKey } from '@/lib/i18n';

const number = new Intl.NumberFormat('en-IN');

export function formatAltitude(metres: number | null | undefined): string {
  return metres == null ? '–' : `${number.format(metres)} m`;
}

export function difficultyLabel(difficulty: number): string {
  return t(`trek.difficulty.${difficulty}` as MessageKey);
}

/** Month numbers (1-12) to short names, in calendar order starting from the season's first month. */
export function formatMonths(months: readonly number[]): string {
  return seasonOrder(months)
    .map((m) => t(`months.${m}` as MessageKey))
    .join(', ');
}

/** Order months so a season that wraps the new year (Dec, Jan, Feb) reads naturally. */
export function seasonOrder(months: readonly number[]): number[] {
  const sorted = [...new Set(months)].filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b);
  if (sorted.length < 2 || sorted.length === 12) return sorted;
  let largestGap = 0;
  let start = 0;
  for (let i = 0; i < sorted.length; i++) {
    const next = sorted[(i + 1) % sorted.length] + (i + 1 === sorted.length ? 12 : 0);
    const gap = next - sorted[i];
    if (gap > largestGap) {
      largestGap = gap;
      start = (i + 1) % sorted.length;
    }
  }
  return [...sorted.slice(start), ...sorted.slice(0, start)];
}
