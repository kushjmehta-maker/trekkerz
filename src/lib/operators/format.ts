import { t } from '@/lib/i18n';
import type { SafetyDisclosure, SafetyField } from './disclosure';

/** Display text for one safety field. Missing values always read "Not disclosed", never blank. */
export function safetyValue(safety: SafetyDisclosure | null, field: SafetyField): string {
  const value = safety?.[field] ?? null;
  if (value === null || value === '') return t('operatorSafety.notDisclosed');
  if (typeof value === 'boolean') return value ? t('operatorSafety.yes') : t('operatorSafety.no');
  if (field === 'trekkersPerGuide') return t('operatorSafety.guideRatio', { n: value });
  if (field === 'maxBatchSize') return t('operatorSafety.people', { n: value });
  return String(value);
}

export function isDisclosed(safety: SafetyDisclosure | null, field: SafetyField): boolean {
  const value = safety?.[field] ?? null;
  return value !== null && value !== '';
}

export function ratingSummary(avg: number | null, count: number): string {
  if (avg === null || count === 0) return t('operatorsPage.noRating');
  const rating = t('operatorsPage.rating', { rating: avg.toFixed(1) });
  return `${rating} · ${count === 1 ? t('operatorsPage.ratingOne') : t('operatorsPage.ratingCount', { count })}`;
}
