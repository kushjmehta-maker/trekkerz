import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { asUser, isoDate, signIn } from './helpers';

const ISSUER = 'E2E Institute of Mountaineering';

// Definition of done 2: log past treks, upload a certificate, get verified by a moderator and
// become a Verified Trekker.
test('a trekker logs treks, a moderator verifies their certificate, and they become a Verified Trekker', async ({ page }) => {
  try {
    await signIn(page, 'member', '/account/logbook');
    await expect(page.getByRole('heading', { name: 'Your logbook' })).toBeVisible();

    await page.getByLabel('Trek', { exact: true }).selectOption({ label: 'Dayara Bugyal' });
    await page.getByLabel('Start date').fill(isoDate(-200));
    await page.getByLabel('End date').fill(isoDate(-196));
    await page.getByRole('button', { name: 'Add to logbook' }).click();
    await expect(page.getByText('Trek added to your logbook.')).toBeVisible();
    const entry = page.getByRole('listitem').filter({ hasText: 'Dayara Bugyal' }).filter({ hasText: 'Self-reported' });
    await expect(entry).toBeVisible();

    await page.getByLabel('Certificate', { exact: true }).selectOption({ label: 'Basic Mountaineering Course' });
    await page.getByLabel('Year').fill('2021');
    await page.getByLabel('Issued by').fill(ISSUER);
    await page.locator('#cert-file').setInputFiles(resolve(__dirname, 'fixtures/certificate.pdf'));
    await expect(page.getByText('Attached: certificate.pdf')).toBeVisible();
    await page.getByRole('button', { name: 'Submit certificate' }).click();
    await expect(page.getByText('Certificate submitted. A moderator will check it.')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: ISSUER })).toContainText('Pending check');

    await signIn(page, 'moderator', '/admin/certifications');
    const item = page.getByRole('listitem').filter({ hasText: ISSUER });
    await expect(item).toContainText('Test Member');
    await expect(item.getByRole('link', { name: /View evidence/ })).toHaveAttribute('href', /\/storage\/v1\/object\/sign\/evidence\//);
    await item.getByRole('button', { name: 'Verify' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: ISSUER })).toHaveCount(0);

    await signIn(page, 'member', '/account');
    await expect(page.getByText('Verified Trekker').first()).toBeVisible();
    await page.goto('/u/test_member');
    await expect(page.getByText('Course certified')).toBeVisible();
    await expect(page.getByText(ISSUER)).toBeVisible();
  } finally {
    const admin = await asUser('admin');
    const { data: certs } = await admin.from('certifications').select('id, file_path').eq('issuer', ISSUER);
    await admin.from('certifications').delete().eq('issuer', ISSUER);
    await admin.from('trek_logs').delete().eq('user_id', (await admin.from('profiles').select('user_id').eq('handle', 'test_member').single()).data!.user_id).is('booking_id', null);
    await admin.auth.signOut();
    const member = await asUser('member');
    const files = (certs ?? []).map((c) => c.file_path).filter((p): p is string => Boolean(p));
    if (files.length) await member.storage.from('evidence').remove(files);
    await member.auth.signOut();
  }
});
