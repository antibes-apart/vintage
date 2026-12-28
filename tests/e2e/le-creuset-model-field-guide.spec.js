const { test, expect } = require('@playwright/test');

for (const lang of ['fr','en']) {
  test(`${lang}: collector reaches model evidence from dating guide`, async ({page}) => {
    await page.goto(`/${lang}/guides/le-creuset-dating-guide.html`);
    await page.locator('a[href="vintage-le-creuset.html#cc-le-creuset-model-field-guide"]').click();
    await expect(page).toHaveURL(/#cc-le-creuset-model-field-guide$/);
    const panel = page.locator('#cc-le-creuset-model-field-guide');
    await expect(panel.getByRole('heading', {level: 2})).toBeVisible();
    await expect(panel.getByRole('heading', {level: 3})).toHaveCount(4);
    await expect(panel.getByRole('heading', {name:'La Mama'})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await panel.locator('a[href="#cc-la-mama-photo"]').click();
    await expect(page).toHaveURL(/#cc-la-mama-photo$/);
    const image = page.locator('#cc-la-mama-photo');
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBeTruthy();
  });
}

test.describe('Museum comparator without JavaScript', () => {
  test.use({javaScriptEnabled: false});
  for (const lang of ['fr','en']) {
    test(`${lang}: La Mama evidence and local archive anchor remain usable`, async ({page}) => {
      await page.goto(`/${lang}/guides/vintage-le-creuset.html#cc-le-creuset-model-field-guide`);
      const card = page.locator('[data-cc-model="la-mama"]');
      const evidence = card.locator('#cc-la-mama-smithsonian');
      await expect(evidence).toContainText(lang === 'fr' ? '22 × 33 × 26,5 cm' : '22 × 33 × 26.5 cm');
      await expect(evidence).toContainText('Julia Child');
      await expect(evidence).toContainText(lang === 'fr' ? 'ne peut être transposée' : 'cannot be transferred');
      await expect(card.locator('a[href="https://americanhistory.si.edu/collections/object/nmah_1001137"]')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
      await card.locator('a[href="#cc-la-mama-photo"]').click();
      await expect(page).toHaveURL(/#cc-la-mama-photo$/);
      await expect(page.locator('#cc-la-mama-photo')).toBeVisible();
    });
  }
});
