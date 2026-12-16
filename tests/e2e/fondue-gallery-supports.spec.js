const {test, expect} = require('@playwright/test');
const profiles = require('../../archive/gallery-profile-groups.json')['archive-fondue-sets'];

for (const [locale, guide] of [
  ['en', 'vintage-le-creuset-fondue-sets.html'],
  ['fr', 'pieces-service-fondue-le-creuset-vintage.html']
]) {
  test(`the ${locale} fondue guide leads to the scoped support photo groups`, async ({page}) => {
    await page.route('https://cookandcollect.eu/img/archive-specimens/**', async route => {
      const asset = new URL(route.request().url()).pathname;
      await route.fulfill({response: await page.request.get(asset)});
    });
    await page.goto(`/${locale}/guides/${guide}`);
    await page.locator('a[href="../archive/#cc-fondue-configuration-compare"]').click();
    const family = page.locator('#browse-archive-fondue-sets');
    if (await family.getAttribute('open') === null) await family.locator('summary').click();
    await expect(family.locator('#cc-fondue-configuration-compare')).toBeVisible();
    await expect(family.locator('figure[data-archive-gallery-only]')).toHaveCount(17);
    for (const profile of profiles) {
      const group = family.locator('.archive-supporting-gallery').filter({hasText: profile.title[locale]});
      await expect(group.locator('figure')).toHaveCount(profile.records.length);
      for (const row of profile.records) {
        const figure = group.locator(`figure[data-archive-gallery-only="${row.specimen}"]`);
        await expect(figure.locator('a')).toHaveCount(0);
        const photo = figure.locator('img');
        await photo.scrollIntoViewIfNeeded();
        await expect.poll(() => photo.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
}
