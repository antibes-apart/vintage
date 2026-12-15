const {test, expect} = require('@playwright/test');

for (const locale of ['en', 'fr']) {
  test(`saucepan footprint examples open from the ${locale} archive`, async ({page}) => {
    await page.goto(`/${locale}/archive/`);
    const drawer = page.locator('#browse-archive-saucepans');
    await drawer.locator('summary').click();
    const section = drawer.locator('#cc-saucepan-footprint');
    await expect(section).toBeVisible();
    await expect(drawer.locator('#cc-saucepan-marks-compare')).toBeVisible();
    await expect(section.locator('article')).toHaveCount(2);
    for (const card of await section.locator('article').all()) {
      const photo = card.locator('img');
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(() => photo.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
      const href = await card.getByRole('link').getAttribute('href');
      const specimen = await page.request.get(`/${locale}/archive/${href}`);
      expect(specimen.ok()).toBeTruthy();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
}
