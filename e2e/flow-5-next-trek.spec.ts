import { expect, test } from '@playwright/test';

// Definition of done 5: the Next Trek finder returns three suggestions with reasons, within the
// safety limits (at most one difficulty step up, at most 1,000 m higher).
test('the Next Trek finder suggests three treks with reasons', async ({ page }) => {
  await page.goto('/next-trek');
  await page.getByLabel('Hardest multi-day trek you have done').selectOption({ label: 'Easy to moderate' });
  await page.getByLabel('Highest altitude you have reached on foot').selectOption({ label: '2,500 to 3,500 m' });
  await page.getByLabel('Your fitness').selectOption({ label: '3: Regular exercise' });
  await page.getByLabel('When do you want to go?').selectOption({ label: 'December' });
  await page.getByRole('button', { name: 'Suggest treks' }).click();
  await expect(page).toHaveURL(/go=1/);

  const results = page.getByRole('region', { name: 'Our suggestions' });
  const suggestions = results.getByRole('list').first().locator(':scope > li');
  await expect(suggestions).toHaveCount(3);
  for (const suggestion of await suggestions.all()) {
    await expect(suggestion.getByRole('heading', { level: 3 }).getByRole('link')).toHaveAttribute('href', /^\/treks\/[a-z0-9-]+$/);
    await expect(suggestion.getByRole('listitem').first()).toBeVisible();
    await expect(suggestion).not.toContainText(/Very difficult|Difficult\b/);
  }
  // Pin Parvati (5,319 m) and Rupin Pass (4,650 m) are beyond the safety limits.
  await expect(results).not.toContainText(/Pin Parvati|Rupin Pass/);
  await results.getByText('How we chose').click();
  // The altitude band counts by its lower bound, so the stricter first-time-high rule applies.
  await expect(results.getByText('Treks rated moderate or easier, reaching at most 4,000 m.')).toBeVisible();
  await expect(results.getByText('Your fitness allows one step up, to moderate.')).toBeVisible();
});
