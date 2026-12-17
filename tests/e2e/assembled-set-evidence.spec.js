const {test, expect} = require('@playwright/test');
const {profiles} = require('../../scripts/pseo/archive-release/assembled-set-evidence.json');
const featureProfiles = profiles.filter(p => ['serving-sets', 'serving-tray-or-warmer'].includes(p.id));
for (const profile of featureProfiles) {
  const anchor = 'cc-' + profile.id;

  for (const locale of ['en', 'fr']) {
    test(`${locale}: buyers can compare ${profile.id} and return from each archive record`, async ({page}) => {
      await page.goto(`/${locale}/archive/`);
      const section = page.locator('#' + anchor);
      await expect(section.getByRole('heading', {name: profile.copy[locale].title, exact: true})).toBeVisible();
      await expect(section.getByRole('link')).toHaveCount(3);
      for (const row of profile.specimens) {
        const card = section.locator('article').filter({has: page.getByRole('heading', {name: row.caption[locale], exact: true})});
        const photo = card.locator('img');
        await expect(photo).toHaveAttribute('src', row.asset.path);
        await photo.scrollIntoViewIfNeeded();
        await expect.poll(() => photo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
        await card.getByRole('link').click();
        await expect(page).toHaveURL(new RegExp(`/${locale}/archive/${row.specimen}\\.html$`));
        await page.getByRole('link', {name: profile.copy[locale].cta, exact: true}).click();
        await expect(page).toHaveURL(new RegExp(`/${locale}/archive/#${anchor}$`));
        await expect(section).toBeVisible();
      }
      await expect(page.locator('#cc-decorated-ware')).toBeAttached();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
