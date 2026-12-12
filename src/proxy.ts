import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';
import { parseComparePair } from '@/lib/treks/compare-pair';

export async function proxy(request: NextRequest) {
  // "b-vs-a" and "a-vs-b" are the same page. Redirect here, before streaming starts, so the 308 status survives.
  const compare = /^\/compare\/([^/]+)$/.exec(request.nextUrl.pathname);
  if (compare) {
    const parsed = parseComparePair(compare[1]);
    if (parsed && parsed.canonical !== compare[1]) {
      const url = request.nextUrl.clone();
      url.pathname = `/compare/${parsed.canonical}`;
      return NextResponse.redirect(url, 308);
    }
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static assets and image optimisation.
    '/((?!_next/static|_next/image|vendor/|favicon.ico|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|gpx|mjs)$).*)',
  ],
};
