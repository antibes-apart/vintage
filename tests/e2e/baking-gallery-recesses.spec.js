const {test, expect} = require('@playwright/test');
const configured = require('../../archive/gallery-profile-groups.json');
const profiles = [...configured['archive-baking-serving-dishes'], ...configured['le-creuset-baking-dishes']];

for (const locale of ['en', 'fr']) {
  test(`the ${locale} archive groups recessed and open-basin photographs on the existing owner`, async ({page}) => {
    await page.route('https://cookandcollect.eu/img/archive-specimens/**', async route => {
      const asset = new URL(route.request().url()).pathname;
      await route.fulfill({response: await page.request.get(asset)});
    });
    await page.goto(`/${locale}/archive/`);
    await page.locator('#archive-baking-serving-dishes .archive-category-open').click();
    await expect(page).toHaveURL(/reference-archive-baking-serving-dishes\.html$/);
    await expect(page.locator('#cc-material-evidence')).toBeAttached();
    await expect(page.locator('#cc-terrine-lid-rim-compare')).toBeAttached();
    await expect(page.locator('#le-creuset-baking-dishes figure[data-archive-gallery-only]')).toHaveCount(6);
    await expect(page.locator('figure[data-archive-owner="archive-baking-serving-dishes"]')).toHaveCount(12);
    for (const profile of profiles) {
      const group = profile.id ? page.locator('#'+profile.id) : page.locator('.archive-supporting-gallery').filter({hasText: profile.title[locale]});
      await expect(group.locator('figure')).toHaveCount(profile.records.length);
      for (const row of profile.records) {
        const figure = group.locator(`figure[data-archive-gallery-only="${row.specimen}"]`);
        await expect(figure.locator('a')).toHaveCount(0);
        const photo = figure.locator('img');
        await photo.scrollIntoViewIfNeeded();
        await expect.poll(() => photo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
      }
    }
    const ids = await page.locator('figure[data-archive-owner=archive-baking-serving-dishes], figure[data-archive-owner=le-creuset-baking-dishes]').evaluateAll(els=>els.map(el=>el.dataset.archiveGalleryOnly));
    expect(ids).toHaveLength(18);
    expect(new Set(ids).size).toBe(18);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
