import { expect, test } from '@playwright/test';
import { asUser, isoDate, signIn } from './helpers';

const RIDGELINE = 'ridgeline-trek-co';

// Definition of done 4: an operator publishes a safety disclosure and batches, sees bookings and
// marks completions.
test('an operator updates the safety disclosure, adds a batch and marks a booking completed', async ({ page }) => {
  const operator = await asUser('operator');
  const { data: op } = await operator.from('operators').select('id, operator_safety(cancellation_policy, carries_oxygen)').eq('slug', RIDGELINE).single();
  const original = op!.operator_safety!;
  const policy = `E2E policy: full refund 45+ days before start (${Date.now()}).`;
  const batchStart = isoDate(120);

  try {
    await signIn(page, 'operator', '/operator');
    await page.getByRole('link', { name: /Ridgeline Trek Co\./ }).click();
    await page.getByRole('link', { name: 'Safety disclosure' }).click();
    await page.getByLabel('Cancellation policy').fill(policy);
    await page.getByRole('group', { name: 'Carries oxygen' }).getByLabel('Yes').check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();

    await page.goto(`/operators/${RIDGELINE}`);
    await expect(page.getByText(policy)).toBeVisible();

    await page.goto(`/operator/${op!.id}/batches`);
    await page.getByLabel('Trek', { exact: true }).selectOption({ label: 'Kareri Lake' });
    await page.getByLabel('Start date').fill(batchStart);
    await expect(page.getByLabel('End date')).not.toHaveValue('');
    await page.getByLabel('Price per person (₹)').fill('8,400');
    await page.getByLabel('Seats').fill('10');
    await page.getByRole('button', { name: 'Add batch' }).click();
    await expect(page.getByText('Batch added.')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: '₹8,400' })).toContainText('10 of 10 seats left');

    await page.getByRole('link', { name: 'Bookings', exact: true }).click();
    const booking = page.getByRole('listitem').filter({ hasText: 'Test Member' }).filter({ hasText: 'Brahmatal' });
    await expect(booking).toContainText('Confirmed');
    await booking.getByRole('button', { name: 'Completed' }).click();
    await expect(booking).toContainText('Completed');
    await expect(booking.getByRole('button', { name: 'Completed' })).toHaveCount(0);
  } finally {
    await operator.from('operator_safety').update({ cancellation_policy: original.cancellation_policy, carries_oxygen: original.carries_oxygen }).eq('operator_id', op!.id);
    await operator.from('batches').delete().eq('operator_id', op!.id).eq('start_date', batchStart).eq('price_minor', 840_000);
    await operator.auth.signOut();
    const admin = await asUser('admin');
    const { data: member } = await admin.from('profiles').select('user_id').eq('handle', 'test_member').single();
    const { data: bookings } = await admin.from('bookings').select('id').eq('user_id', member!.user_id).eq('completion_status', 'completed');
    for (const b of bookings ?? []) await admin.rpc('set_booking_completion', { p_booking_id: b.id, p_status: 'pending' });
    await admin.auth.signOut();
  }
});
