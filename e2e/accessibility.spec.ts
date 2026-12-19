import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signIn, type SeedUser } from './helpers';

const PUBLIC_PAGES = [
  '/',
  '/treks',
  '/treks/kedarkantha',
  '/treks/kedarkantha/operators',
  // Trek with its own footage: full-bleed hero, story reel, photo pins on the map.
  '/treks/buran-ghati',
  '/operators/ridgeline-trek-co',
  // Booked on its own website: "Book on website" buttons and the how-to-book section.
  '/operators/snowline-expeditions',
  '/next-trek?go=1&experience=2&altitude=2500&fitness=3&month=12',
  '/compare/brahmatal-vs-kedarkantha',
  '/login',
  '/offline',
  '/privacy',
  '/operator-terms',
  '/contact',
  '/goodbye',
  '/list-with-us',
];

const SIGNED_IN_PAGES: [SeedUser, string[]][] = [
  ['member', ['/account', '/account/logbook', '/account/bookings', '/contribute/new', '/partners/apply']],
  [
    'operator',
    [
      '/operator',
      '/operator/aa8ead8b-187f-4bae-8145-8ebf4d68a63f/verification',
      '/operator/aa8ead8b-187f-4bae-8145-8ebf4d68a63f/safety',
      '/operator/aa8ead8b-187f-4bae-8145-8ebf4d68a63f/batches',
      '/operator/aa8ead8b-187f-4bae-8145-8ebf4d68a63f/bookings',
    ],
  ],
  ['admin', ['/admin', '/admin/reports', '/admin/operators', '/admin/partners', '/admin/users']],
];

async function expectNoSeriousViolations(page: Page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // The WebGL map canvas and Next's dev overlay are third-party surfaces.
    .exclude('.maplibregl-map')
    .exclude('nextjs-portal')
    .analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')})`)).toEqual([]);
}

for (const path of PUBLIC_PAGES) {
  test(`no serious accessibility violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expectNoSeriousViolations(page);
  });
}

for (const [user, paths] of SIGNED_IN_PAGES) {
  test(`no serious accessibility violations on ${user} pages`, async ({ page }) => {
    await signIn(page, user, paths[0]);
    for (const path of paths) {
      await test.step(path, async () => {
        await page.goto(path);
        await expectNoSeriousViolations(page);
      });
    }
  });
}
