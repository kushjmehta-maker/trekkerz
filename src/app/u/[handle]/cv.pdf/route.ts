import { connection } from 'next/server';
import { getPublicProfile } from '@/lib/data/profiles';
import { siteUrl } from '@/lib/env';
import { t } from '@/lib/i18n';
import { buildTrekCv } from '@/lib/logbook/cv-pdf';

const HANDLE = /^[a-z0-9_]{3,30}$/;

export async function GET(_request: Request, ctx: RouteContext<'/u/[handle]/cv.pdf'>) {
  const { handle } = await ctx.params;
  if (!HANDLE.test(handle)) return new Response('Not found', { status: 404 });

  const profile = await getPublicProfile(handle);
  if (!profile) return new Response('Not found', { status: 404 });

  await connection();
  const pdf = await buildTrekCv({
    ...profile,
    profileUrl: `${siteUrl()}/u/${profile.handle}`,
    generatedAt: new Date(),
  });

  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${t('cv.fileName', { handle: profile.handle })}"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
