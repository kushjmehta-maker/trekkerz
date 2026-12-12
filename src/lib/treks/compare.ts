import { difficultyLabel, formatAltitude, formatMonths, seasonOrder } from '@/lib/format';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { TrekSummary } from './types';

import { comparePairSlug } from './compare-pair';

export { comparePairSlug, parseComparePair } from './compare-pair';

/** How alike two treks are for a reader choosing between them. Higher is more similar. */
export function similarityScore(a: TrekSummary, b: TrekSummary): number {
  let score = 0;
  if (a.regionSlug === b.regionSlug) score += 2;
  const difficultyGap = Math.abs(a.difficulty - b.difficulty);
  score += difficultyGap === 0 ? 3 : difficultyGap === 1 ? 1.5 : -2 * (difficultyGap - 1);
  const sharedMonths = a.bestMonths.filter((m) => b.bestMonths.includes(m)).length;
  score += Math.min(sharedMonths, 4) * 0.75;
  if (a.maxAltitudeM != null && b.maxAltitudeM != null) {
    const gap = Math.abs(a.maxAltitudeM - b.maxAltitudeM);
    score += gap <= 300 ? 1.5 : gap <= 700 ? 0.5 : 0;
  }
  if (a.durationDays != null && b.durationDays != null && Math.abs(a.durationDays - b.durationDays) <= 1) {
    score += 1;
  }
  return score;
}

/** The treks most worth comparing with `trek`, most similar first; ties break by name. */
export function relatedTreks(trek: TrekSummary, all: TrekSummary[], limit = 3): TrekSummary[] {
  return all
    .filter((other) => other.id !== trek.id)
    .map((other) => ({ other, score: similarityScore(trek, other) }))
    .sort((x, y) => y.score - x.score || x.other.name.localeCompare(y.other.name))
    .slice(0, limit)
    .map(({ other }) => other);
}

/** Canonical pair slugs worth prerendering and listing in the sitemap: each trek with its closest matches. */
export function suggestedComparePairs(treks: TrekSummary[], perTrek = 3): string[] {
  const pairs = new Set<string>();
  for (const trek of treks) {
    for (const other of relatedTreks(trek, treks, perTrek)) {
      pairs.add(comparePairSlug(trek.slug, other.slug));
    }
  }
  return [...pairs].sort();
}

/** Plain-language differences between two treks, for the top of a comparison page. */
export function compareHighlights(a: TrekSummary, b: TrekSummary): string[] {
  const lines: string[] = [];

  if (a.maxAltitudeM != null && b.maxAltitudeM != null) {
    const [high, low] = a.maxAltitudeM >= b.maxAltitudeM ? [a, b] : [b, a];
    lines.push(
      high.maxAltitudeM! - low.maxAltitudeM! >= 100
        ? t('compare.higher', { name: high.name, high: formatAltitude(high.maxAltitudeM), low: formatAltitude(low.maxAltitudeM) })
        : t('compare.similarAltitude', { altitude: formatAltitude(Math.max(a.maxAltitudeM, b.maxAltitudeM)) }),
    );
  }

  if (a.difficulty !== b.difficulty) {
    const [hard, easy] = a.difficulty > b.difficulty ? [a, b] : [b, a];
    lines.push(
      t('compare.harder', { name: hard.name, hard: difficultyLabel(hard.difficulty), easy: difficultyLabel(easy.difficulty) }),
    );
  } else {
    lines.push(t('compare.sameDifficulty', { difficulty: difficultyLabel(a.difficulty) }));
  }

  if (a.durationDays != null && b.durationDays != null) {
    if (a.durationDays !== b.durationDays) {
      const [short, long] = a.durationDays < b.durationDays ? [a, b] : [b, a];
      lines.push(t('compare.shorter', { name: short.name, short: short.durationDays!, long: long.durationDays! }));
    } else {
      lines.push(t('compare.sameDuration', { days: a.durationDays }));
    }
  }

  const shared = seasonOrder(a.bestMonths.filter((m) => b.bestMonths.includes(m)));
  lines.push(
    shared.length > 0
      ? t('compare.sharedSeason', { months: formatMonths(shared) })
      : t('compare.differentSeasons', {
          a: a.name,
          aMonths: formatMonths(a.bestMonths),
          b: b.name,
          bMonths: formatMonths(b.bestMonths),
        }),
  );

  if (a.fromPrice && b.fromPrice && a.fromPrice.currency === b.fromPrice.currency) {
    const currency = a.fromPrice.currency;
    if (a.fromPrice.amountMinor !== b.fromPrice.amountMinor) {
      const [cheap, dear] = a.fromPrice.amountMinor < b.fromPrice.amountMinor ? [a, b] : [b, a];
      lines.push(
        t('compare.cheaper', {
          name: cheap.name,
          cheap: formatMoney(cheap.fromPrice!.amountMinor, currency),
          dear: formatMoney(dear.fromPrice!.amountMinor, currency),
        }),
      );
    } else {
      lines.push(t('compare.samePrice', { price: formatMoney(a.fromPrice.amountMinor, currency) }));
    }
  }

  if (a.regionSlug !== b.regionSlug) {
    lines.push(t('compare.differentRegions', { a: a.name, aRegion: a.regionName, b: b.name, bRegion: b.regionName }));
  }

  return lines;
}
