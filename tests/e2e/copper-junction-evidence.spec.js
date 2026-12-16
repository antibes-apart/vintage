const {test, expect} = require('@playwright/test');
const evidence = require('../../scripts/pseo/copper-junction-evidence.json');

for (const locale of ['en', 'fr']) {
  test(`the ${locale} copper guide connects both views of the same handle joint`, async ({page}) => {
    await page.goto(`/${locale}/guides/vintage-french-copper-cookware.html#cc-copper-junction-evidence`);
    const panel = page.locator('#cc-copper-junction-evidence');
    await expect(panel).toBeVisible();
    await expect(panel.locator('figure')).toHaveCount(2);
    for (const [index, view] of evidence.views.entries()) {
      const img = panel.locator('img').nth(index);
      await expect(img).toHaveAttribute('src', `../../selection/${evidence.specimen}/${view.file}`);
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate(photo => photo.naturalWidth)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await panel.getByRole('link').click();
    await expect(page).toHaveURL(/e-dehillerin-copper-cookware\.html#guide-s3$/);
    await expect(page.locator('#guide-s3')).toBeVisible();
  });
}
