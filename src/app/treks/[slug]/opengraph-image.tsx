import { ImageResponse } from 'next/og';
import { getTrekDetail, getTrekSummaries } from '@/lib/data/treks';
import { siteUrl } from '@/lib/env';
import { difficultyLabel, formatAltitude, formatMonths } from '@/lib/format';
import { t } from '@/lib/i18n';
import { SHARE_IMAGE_SIZE, ShareCard } from '../../share-card';

export const alt = t('share.trekAlt');
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams() {
  const treks = await getTrekSummaries();
  return treks.map((trek) => ({ slug: trek.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const trek = await getTrekDetail(slug);
  const host = new URL(siteUrl()).host;
  if (!trek) return new ImageResponse(<ShareCard title={t('app.name')} subtitle={t('share.siteSubtitle')} host={host} />, SHARE_IMAGE_SIZE);
  const facts = [
    difficultyLabel(trek.difficulty),
    trek.durationDays ? t('trek.days', { count: trek.durationDays }) : null,
    trek.maxAltitudeM ? t('share.upTo', { altitude: formatAltitude(trek.maxAltitudeM) }) : null,
    trek.bestMonths.length ? formatMonths(trek.bestMonths) : null,
  ].filter((fact): fact is string => Boolean(fact));
  return new ImageResponse(
    <ShareCard title={trek.name} subtitle={t('share.trekSubtitle', { region: trek.region.name })} facts={facts} host={host} />,
    SHARE_IMAGE_SIZE,
  );
}
