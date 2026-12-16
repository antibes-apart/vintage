'use strict';
const {test, expect} = require('@playwright/test');
const pins = require('../../scripts/pseo/archive-bridge-handle-evidence.json');

for(const lang of ['en','fr']) {
  test(`${lang}: both archive bridge-handle records open from the existing makers guide`, async ({page}) => {
    const route = `/${lang}/guides/european-enamelled-cast-iron-makers.html`;
    await page.goto(route);
    const block = page.locator('#cc-bridge-handle');
    await expect(block.getByRole('heading', {level:2})).toBeVisible();
    await expect(page.locator('#cc-maker-attribution')).toBeAttached();
    await expect(block.getByRole('img')).toHaveCount(4);
    for(const [i,row] of pins.entries()) {
      const card = block.locator('article').nth(i);
      for(const [j,view] of row.views.entries()) {
        const image=card.getByRole('img').nth(j);
        await expect(image).toHaveAttribute('src',view.public_url);
        await expect(image).toHaveAttribute('loading','lazy');
        await expect(image).toHaveAttribute('alt',/\S/);
      }
      await card.getByRole('link').click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/archive/${row.specimen}\\.html$`));
      await expect(page.locator('.archive-not-for-sale')).toBeVisible();
      await page.goBack();
    }
    for (const width of [320,390,1280]) {
      await page.setViewportSize({width,height:800});
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    }
  });
}
