import { expect, test } from '@playwright/test';
import { asUser, signIn } from './helpers';

// Definition of done 1: find a trek by month and difficulty, read its page, compare operators and
// book a batch in test mode.
test('a visitor finds a trek, compares operators and books in test mode', async ({ page }) => {
  let bookingUrl: string | null = null;
  try {
    await page.goto('/treks');
    await page.getByLabel('Month').selectOption({ label: 'Dec' });
    await page.getByLabel('Difficulty').selectOption({ label: 'Easy to moderate' });
    await page.getByRole('button', { name: 'Show treks' }).click();
    await expect(page).toHaveURL(/month=12/);
    await expect(page).toHaveURL(/difficulty=2/);
    await page.getByRole('link', { name: 'Kedarkantha', exact: true }).first().click();

    await expect(page.getByRole('heading', { level: 1, name: 'Kedarkantha' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Safety on this trek' })).toContainText(/altitude sickness/i);
    await expect(page.getByRole('heading', { level: 2, name: 'Day-by-day itinerary' })).toBeVisible();

    await page.getByRole('link', { name: /Compare \d+ operators/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Operators for Kedarkantha' })).toBeVisible();
    const headers = page.getByRole('columnheader');
    await expect(headers.first()).toContainText('Ridgeline Trek Co.');
    await expect(page.getByRole('table')).toContainText('Not disclosed');
    await expect(headers.filter({ hasText: 'Sponsored' })).toHaveCount(1);

    await page.getByRole('link', { name: /^Book Kedarkantha with Ridgeline Trek Co\./ }).first().click();
    await expect(page).toHaveURL(/\/login/);
    const bookPath = new URL(page.url()).searchParams.get('next')!;
    await signIn(page, 'member', bookPath);

    await page.getByLabel('Number of trekkers').selectOption('2');
    await page.getByLabel('Age').first().fill('31');
    await page.getByLabel('Full name (as on ID)').nth(1).fill('E2E Companion');
    await page.getByLabel('Age').nth(1).fill('29');
    await page.getByLabel('Mobile number').fill('+91 98765 43210');
    await page.getByLabel('Name', { exact: true }).fill('E2E Emergency Contact');
    await page.getByLabel('Phone number').fill('+91 91234 56789');
    await page.getByLabel(/I have read the cancellation policy/).check();
    await expect(page.getByText(/Pay now/)).toBeVisible();
    await page.getByRole('button', { name: 'Continue to payment' }).click();

    await expect(page).toHaveURL(/\/account\/bookings\/[0-9a-f-]{36}$/);
    bookingUrl = page.url();
    await expect(page.getByText(/left to pay/)).toBeVisible();
    await page.getByRole('button', { name: /Complete test payment/ }).click();
    await expect(page.getByText('Your trek is booked')).toBeVisible();
    await expect(page.getByText('E2E Companion (29)')).toBeVisible();
  } finally {
    if (bookingUrl) {
      const admin = await asUser('admin');
      const id = bookingUrl.split('/').pop()!;
      await admin.from('bookings').delete().eq('id', id);
      await admin.auth.signOut();
    }
  }
});
