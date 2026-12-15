import { ImageResponse } from 'next/og';
import { getListedOperators, getOperatorBySlug } from '@/lib/data/operators';
import { siteUrl } from '@/lib/env';
import { t } from '@/lib/i18n';
import { disclosedCount, SAFETY_FIELDS } from '@/lib/operators/disclosure';
import { SHARE_IMAGE_SIZE, ShareCard } from '../../share-card';

export const alt = t('share.operatorAlt');
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams() {
  const operators = await getListedOperators();
  return operators.length ? operators.map((o) => ({ slug: o.slug })) : [{ slug: 'none' }];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const operator = await getOperatorBySlug(slug);
  const host = new URL(siteUrl()).host;
  if (!operator) return new ImageResponse(<ShareCard title={t('app.name')} subtitle={t('share.siteSubtitle')} host={host} />, SHARE_IMAGE_SIZE);
  const facts = [
    operator.verified ? t('share.verifiedOperator') : null,
    t('share.disclosure', { count: disclosedCount(operator.safety), total: SAFETY_FIELDS.length }),
    operator.ratingCount > 0 && operator.ratingAvg !== null
      ? t('share.rating', { rating: operator.ratingAvg.toFixed(1), count: operator.ratingCount })
      : null,
  ].filter((fact): fact is string => Boolean(fact));
  const regions = operator.regions.map((r) => r.name).join(', ');
  return new ImageResponse(
    <ShareCard title={operator.name} subtitle={regions ? t('share.operatorSubtitle', { regions }) : t('share.operatorSubtitleNoRegion')} facts={facts} host={host} />,
    SHARE_IMAGE_SIZE,
  );
}
