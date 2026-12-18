import { clientIp, isBot, outboundUrl, signedInUserId, visitorHash } from '@/lib/gear/outbound';
import { createAdminClient } from '@/lib/supabase/admin';
import { createPublicClient } from '@/lib/supabase/public';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * "Book on the operator's website": records the click, then redirects to the departure's own page
 * on the operator's website (or the operator's booking page) with ref=trekkerz and UTM tags, so
 * the operator's own system sees where the trekker came from. Booking and payment happen there;
 * Trekkerz is not part of that transaction. robots.txt keeps crawlers out of /api.
 */
export async function GET(request: Request, ctx: RouteContext<'/api/go/[operatorId]'>) {
  const { operatorId } = await ctx.params;
  if (!UUID.test(operatorId)) return new Response('Not found', { status: 404 });

  const batchParam = new URL(request.url).searchParams.get('batch');
  const batchId = batchParam && UUID.test(batchParam) ? batchParam : null;

  const supabase = createPublicClient();
  const [{ data: operator }, { data: batch }] = await Promise.all([
    supabase.from('operators').select('booking_method, booking_url').eq('id', operatorId).eq('listed', true).maybeSingle(),
    batchId
      ? supabase.from('batches').select('booking_url').eq('id', batchId).eq('operator_id', operatorId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const target = operator?.booking_method === 'website' ? (batch?.booking_url ?? operator.booking_url) : null;
  const destination = target ? outboundUrl(target, 'trekkerz') : null;
  if (!destination) return new Response('Not found', { status: 404 });

  const userAgent = request.headers.get('user-agent');
  // Only the server records clicks (with the secret key): the visitor hash uses a server-side salt.
  const admin = createAdminClient();
  if (admin && !isBot(userAgent)) {
    try {
      const day = new Date().toISOString().slice(0, 10);
      const { error } = await admin.rpc('record_operator_click', {
        p_operator_id: operatorId,
        p_batch_id: batchId ?? undefined,
        p_user_id: (await signedInUserId()) ?? undefined,
        p_visitor_hash: visitorHash(clientIp(request.headers), userAgent ?? '', day, process.env.CLICK_HASH_SALT ?? ''),
      });
      if (error) console.error('record_operator_click failed', { code: error.code });
    } catch (error) {
      // Never block the trekker on analytics.
      console.error('record_operator_click failed', { message: error instanceof Error ? error.message : String(error) });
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
