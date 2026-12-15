import { ImageResponse } from 'next/og';
import { siteUrl } from '@/lib/env';
import { t } from '@/lib/i18n';
import { SHARE_IMAGE_SIZE, ShareCard } from './share-card';

export const alt = t('app.tagline');
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    <ShareCard title={t('app.tagline')} subtitle={t('share.siteSubtitle')} host={new URL(siteUrl()).host} />,
    SHARE_IMAGE_SIZE,
  );
}
