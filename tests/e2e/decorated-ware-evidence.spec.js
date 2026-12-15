const {test, expect} = require('@playwright/test');
const rows = require('../../scripts/pseo/archive-release/decorated-ware-evidence.json');

for (const locale of ['en', 'fr']) {
  test(`the ${locale} decorated ware comparison distinguishes the photographed surfaces`, async ({page}) => {
    await page.goto(`/${locale}/archive/`);
    await page.locator('#other > summary').click();
    const section = page.locator('#other #cc-decorated-ware');
    await expect(section).toBeVisible();
    for (const [i, row] of rows.entries()) {
      const image = section.locator('img').nth(i);
      await expect(image).toHaveAttribute('src', row.asset.path);
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(photo => photo.naturalWidth)).toBeGreaterThan(0);
    }
    await expect(section.getByRole('link')).toHaveCount(2);
    for (const link of await section.getByRole('link').all()) {
      const href = await link.getAttribute('href');
      expect((await page.request.get(`/${locale}/archive/${href}`)).ok()).toBeTruthy();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
}
