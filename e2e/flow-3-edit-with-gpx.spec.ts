import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { asUser, signIn } from './helpers';

const SLUG = 'beas-kund';

// Definition of done 3: a Verified Trekker proposes an edit with a GPX track; a moderator approves it
// and it appears on the page. Cleanup restores the data; the cached page refreshes within the hour.
test('a Verified Trekker proposes an edit with a GPX track and a moderator publishes it', async ({ page }) => {
  const admin = await asUser('admin');
  const { data: trek } = await admin.from('treks').select('id, summary').eq('slug', SLUG).single();
  const originalSummary = trek!.summary;
  const summary = `${originalSummary} The Bakarthach camp now has a spring-fed water point (E2E ${Date.now()}).`;

  try {
    await signIn(page, 'verified', `/treks/${SLUG}/edit`);
    await expect(page.getByRole('heading', { level: 1, name: 'Suggest an edit: Beas Kund' })).toBeVisible();
    await page.getByLabel('Summary', { exact: true }).fill(summary);
    await page.getByLabel('Choose a GPX file').setInputFiles(resolve(__dirname, 'fixtures/beas-kund.gpx'));
    await expect(page.getByText(/25 points, [\d.]+ km, highest point 3,700 m/)).toBeVisible();
    await page.getByLabel('Note for the reviewer').fill('Walked this in Sept 2026; track recorded on my phone.');
    await page.getByRole('button', { name: 'Submit edit for review' }).click();
    await expect(page.getByText('Thanks. Your edit is waiting for review.')).toBeVisible();

    await signIn(page, 'moderator', '/admin/revisions');
    await page.getByRole('listitem').filter({ hasText: 'Edit to Beas Kund' }).getByRole('link', { name: 'Review' }).click();
    await expect(page.getByRole('heading', { name: 'GPX track' })).toBeVisible();
    await expect(page.getByRole('table')).toContainText('spring-fed water point');
    await page.getByRole('button', { name: 'Approve and publish' }).click();
    await expect(page.getByText('Done. The queue has been updated.')).toBeVisible();

    await page.goto(`/treks/${SLUG}`);
    await expect(page.getByText(summary).first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Route map' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download GPX track' })).toBeVisible();
    await expect(page.getByText('Verified GPX track.')).toBeVisible();
  } finally {
    const verified = await asUser('verified');
    const { data: me } = await verified.auth.getUser();
    const { data: tracks } = await admin.from('gpx_tracks').select('id, storage_path').eq('trek_id', trek!.id).eq('uploader_id', me.user!.id);
    await admin.from('trek_revisions').delete().eq('trek_id', trek!.id).eq('editor_id', me.user!.id);
    await admin.from('gpx_tracks').delete().in('id', (tracks ?? []).map((t) => t.id));
    await admin.from('treks').update({ summary: originalSummary }).eq('id', trek!.id);
    const paths = (tracks ?? []).map((t) => t.storage_path).filter((p): p is string => Boolean(p));
    if (paths.length) await verified.storage.from('gpx').remove(paths);
    await verified.auth.signOut();
    await admin.auth.signOut();
  }
});
