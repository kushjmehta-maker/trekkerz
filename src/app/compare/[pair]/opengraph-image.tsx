import { ImageResponse } from 'next/og';
import { getTrekSummaries } from '@/lib/data/treks';
import { siteUrl } from '@/lib/env';
import { formatAltitude } from '@/lib/format';
import { t } from '@/lib/i18n';
import { parseComparePair, suggestedComparePairs } from '@/lib/treks/compare';
import { SHARE_IMAGE_SIZE, ShareCard } from '../../share-card';

export const alt = t('share.compareAlt');
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams() {
  const pairs = suggestedComparePairs(await getTrekSummaries());
  return pairs.length ? pairs.map((pair) => ({ pair })) : [{ pair: 'none-vs-none' }];
}

export default async function Image({ params }: { params: Promise<{ pair: string }> }) {
  const parsed = parseComparePair((await params).pair);
  const treks = await getTrekSummaries();
  const a = parsed && treks.find((trek) => trek.slug === parsed.a);
  const b = parsed && treks.find((trek) => trek.slug === parsed.b);
  const host = new URL(siteUrl()).host;
  if (!a || !b) return new ImageResponse(<ShareCard title={t('app.name')} subtitle={t('share.siteSubtitle')} host={host} />, SHARE_IMAGE_SIZE);
  const fact = (trek: typeof a) => `${trek.name}: ${t('trek.days', { count: trek.durationDays ?? '–' })}, ${formatAltitude(trek.maxAltitudeM)}`;
  return new ImageResponse(
    <ShareCard title={t('compare.title', { a: a.name, b: b.name })} subtitle={t('share.compareSubtitle')} facts={[fact(a), fact(b)]} host={host} />,
    SHARE_IMAGE_SIZE,
  );
}
