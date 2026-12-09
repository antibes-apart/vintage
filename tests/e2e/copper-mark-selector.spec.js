const { test, expect } = require('@playwright/test');

const route = '/en/guides/vintage-french-copper-cookware.html';

test('copper selector compares photographs without attributing unknown cookware', async ({ page }) => {
  await page.goto(route);
  const selector = page.locator('#copper-mark-check');
  const field = selector.getByLabel('Text on the mark');
  const result = selector.getByRole('status');
  const matches = selector.locator('.copper-selector-matches');

  await field.fill('Cuivralec');
  await selector.getByRole('button', { name: 'Compare marks' }).click();
  await expect(result).toContainText('A photographed reference');
  await expect(matches.getByRole('link', { name: /photo/ })).toHaveCount(2);
  await selector.getByLabel('How does the mark appear?').selectOption('label');
  await field.press('Enter');
  await expect(matches.getByRole('link', { name: /photo/ })).toHaveCount(1);

  await field.fill('Made in France');
  await field.press('Enter');
  await expect(result).toContainText('Country mark only');
  await expect(matches).toBeHidden();

  await field.fill('Jacquotot');
  await field.press('Enter');
  await expect(result).toContainText('No reference in this guide yet');
  await expect(matches).toBeHidden();
  await expect(page).toHaveURL(new RegExp(route + '$'));
});

test.describe('copper selector progressive enhancement', () => {
  test.use({ javaScriptEnabled: false });

  test('photographs remain available without JavaScript', async ({ page, request }) => {
    await page.goto(route);
    const selector = page.locator('#copper-mark-check');
    await expect(selector.getByRole('button', { name: 'Compare marks' })).toBeHidden();
    await selector.getByText('Browse the photographed marks').click();
    const photos = selector.getByRole('link');
    await expect(photos).toHaveCount(3);
    const hrefs = await photos.evaluateAll((links) => links.map((link) => link.href));
    for (const href of hrefs) {
      expect(new URL(href).origin).toBe(new URL(page.url()).origin);
      const photo = await request.get(href);
      expect(photo.ok()).toBe(true);
      expect(photo.headers()['content-type']).toMatch(/^image\//);
    }
  });
});
