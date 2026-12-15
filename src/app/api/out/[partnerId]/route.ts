import { clientIp, isBot, outboundUrl, visitorHash } from '@/lib/gear/outbound';
import { createPublicClient } from '@/lib/supabase/public';
import { createClient } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Outbound link to a gear partner: records the click, then redirects with our affiliate code.
 * Links point here with rel="sponsored nofollow", and robots.txt keeps crawlers out of /api.
 */
export async function GET(request: Request, ctx: RouteContext<'/api/out/[partnerId]'>) {
  const { partnerId } = await ctx.params;
  if (!UUID.test(partnerId)) return new Response('Not found', { status: 404 });

  const { data: partner } = await createPublicClient()
    .from('gear_partners')
    .select('url, affiliate_code')
    .eq('id', partnerId)
    .eq('active', true)
    .maybeSingle();
  const destination = partner ? outboundUrl(partner.url, partner.affiliate_code) : null;
  if (!destination) return new Response('Not found', { status: 404 });

  const trekParam = new URL(request.url).searchParams.get('trek');
  const trekId = trekParam && UUID.test(trekParam) ? trekParam : null;
  const userAgent = request.headers.get('user-agent');

  if (!isBot(userAgent)) {
    try {
      // The cookie-aware client records the signed-in user, if any; anonymous clicks are fine too.
      const supabase = await createClient();
      const day = new Date().toISOString().slice(0, 10);
      const { error } = await supabase.rpc('record_gear_click', {
        p_partner_id: partnerId,
        p_trek_id: trekId ?? undefined,
        p_visitor_hash: visitorHash(clientIp(request.headers), userAgent ?? '', day, process.env.CLICK_HASH_SALT ?? ''),
      });
      if (error) console.error('record_gear_click failed', { code: error.code });
    } catch (error) {
      // Never block the visitor on analytics.
      console.error('record_gear_click failed', { message: error instanceof Error ? error.message : String(error) });
    }
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: destination,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'origin',
    },
  });
}
