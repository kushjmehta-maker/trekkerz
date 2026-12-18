import { createHash } from 'node:crypto';

/**
 * The partner's URL with our affiliate code and campaign tags added. Only http(s) URLs are
 * allowed, so a bad partner record can never turn the redirect into javascript: or data: links.
 */
export function outboundUrl(partnerUrl: string, affiliateCode: string | null): string | null {
  let url: URL;
  try {
    url = new URL(partnerUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (affiliateCode) url.searchParams.set('ref', affiliateCode);
  url.searchParams.set('utm_source', 'trekkerz');
  url.searchParams.set('utm_medium', 'referral');
  return url.toString();
}

/** Crawlers and link-preview bots follow links too; their visits are not clicks. */
export function isBot(userAgent: string | null): boolean {
  if (!userAgent) return true;
  return /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|curl|wget/i.test(userAgent);
}

/**
 * Salted hash of the visitor for de-duplicating clicks. It changes daily, and the IP itself is
 * never stored.
 */
export function visitorHash(ip: string, userAgent: string, day: string, salt: string): string {
  return createHash('sha256').update(`${salt}|${day}|${ip}|${userAgent}`).digest('hex');
}

/** First address in X-Forwarded-For (set by Vercel), else X-Real-IP. */
export function clientIp(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'unknown';
}

/** The signed-in visitor's id from the session cookie, if any; clicks are recorded with it. */
export async function signedInUserId(): Promise<string | null> {
  try {
    const { createClient } = await import('@/lib/supabase/server');
    const { data } = await (await createClient()).auth.getClaims();
    return data?.claims?.sub ?? null;
  } catch {
    return null;
  }
}
