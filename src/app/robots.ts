import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/account', '/operator', '/admin', '/login', '/auth/', '/contribute', '/treks/*/edit', '/book/'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
