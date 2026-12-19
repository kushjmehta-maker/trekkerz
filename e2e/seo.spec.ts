import { expect, test } from '@playwright/test';

// Search Console reports sitemap URLs it cannot index. Every URL in the sitemap must load, must not
// be noindex, and must declare itself as the canonical URL (not another page).
test('every sitemap URL is indexable and canonical to itself', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(urls.length).toBeGreaterThan(5);

  const problems: string[] = [];
  for (const url of urls) {
    const { pathname, origin } = new URL(url);
    const response = await request.get(pathname, { maxRedirects: 0 });
    if (response.status() !== 200) {
      problems.push(`${pathname}: status ${response.status()}`);
      continue;
    }
    const html = await response.text();
    const robots = html.match(/<meta name="robots" content="([^"]+)"/)?.[1] ?? '';
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (/noindex/.test(robots) || /noindex/.test(response.headers()['x-robots-tag'] ?? '')) problems.push(`${pathname}: noindex`);
    if (!canonical) problems.push(`${pathname}: no canonical`);
    else if (canonical !== `${origin}${pathname}` && !(pathname === '/' && canonical === origin)) {
      problems.push(`${pathname}: canonical ${canonical}`);
    }
  }
  expect(problems).toEqual([]);
});

test('/index redirects to the home page', async ({ request }) => {
  const response = await request.get('/index', { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe('/');
});
