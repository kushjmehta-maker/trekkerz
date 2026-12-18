import type { MetadataRoute } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import { getListedOperators } from '@/lib/data/operators';
import { tags } from '@/lib/data/tags';
import { getRegions, getTrekSummaries } from '@/lib/data/treks';
import { siteUrl } from '@/lib/env';
import { suggestedComparePairs } from '@/lib/treks/compare';
import { isIndexable } from '@/lib/treks/seo';

/** Sample treks are left out until verified (see isIndexable); their pages are also noindex. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  'use cache';
  cacheLife('hours');
  cacheTag(tags.treks, tags.regions, tags.operators);

  const base = siteUrl();
  const [treks, regions, operators] = await Promise.all([getTrekSummaries(), getRegions(), getListedOperators()]);
  const indexable = treks.filter(isIndexable);

  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/treks`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/next-trek`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/list-with-us`, changeFrequency: 'monthly', priority: 0.4 },
    ...['/terms', '/privacy', '/refunds', '/operator-terms', '/contact'].map((path) => ({ url: `${base}${path}`, changeFrequency: 'yearly' as const, priority: 0.2 })),
    ...regions.map((region) => ({ url: `${base}/regions/${region.slug}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...indexable.map((trek) => ({
      url: `${base}/treks/${trek.slug}`,
      lastModified: trek.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...indexable.map((trek) => ({
      url: `${base}/treks/${trek.slug}/operators`,
      changeFrequency: 'daily' as const,
      priority: 0.6,
    })),
    { url: `${base}/operators`, changeFrequency: 'weekly' as const, priority: 0.6 },
    ...operators
      .filter(isIndexable)
      .map((operator) => ({ url: `${base}/operators/${operator.slug}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...suggestedComparePairs(indexable).map((pair) => ({
      url: `${base}/compare/${pair}`,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
  ];
}
