import { expect, test } from '@playwright/test';

// Needs a production build, where the service worker registers:
//   npm run build && npx next start -p 3100
//   E2E_PROD_BASE_URL=http://localhost:3100 npx playwright test offline
const prodUrl = process.env.E2E_PROD_BASE_URL;

test.skip(!prodUrl, 'Set E2E_PROD_BASE_URL to a production server to test offline support.');

test('a saved trek page and its GPX open without a connection', async ({ page, context }) => {
  await page.goto(`${prodUrl}/treks/hampta-pass`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The first visit installs the worker; reload so it controls the page.
  await page.reload();
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await page.getByRole('button', { name: 'Save for offline' }).click();
  await expect(page.getByText(/Saved for offline on/)).toBeVisible();
  const gpxUrl = await page.locator('a[href*="/gpx/"]').first().getAttribute('href');

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Hampta Pass' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Safety on this trek' })).toContainText(/altitude sickness/i);
    expect(await page.evaluate(async (url) => (await fetch(url!, { mode: 'cors' })).status, gpxUrl)).toBe(200);

    await page.goto(`${prodUrl}/treks/rupin-pass`);
    await expect(page.getByRole('heading', { level: 1, name: 'Saved for offline' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Hampta Pass/ })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
