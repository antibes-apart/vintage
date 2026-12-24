'use strict';
const { test, expect } = require('@playwright/test');

for (const lang of ['en', 'fr']) for (const enabled of [true, false]) {
  test.describe(`Copper lining · ${lang} · JS ${enabled}`, () => {
    test.use({ javaScriptEnabled: enabled });
    test('read both photographs and follow the inspection links', async ({ page }) => {
      const root = '/' + lang + '/guides/';
      const answer = 'vintage-french-copper-cookware.html#guide-s6';
      const section = page.locator('[aria-labelledby="guide-s6"]');
      await page.goto(root + answer);
      await expect(section).toContainText('sans étamage');
      await expect(section.locator('img')).toHaveCount(2);
      for (const image of await section.locator('img').all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      for (const href of ['e-dehillerin-copper-cookware.html#guide-s3', 'lecellier-cuivralec.html#guide-s5',
        'mauviel-vintage-copper-cookware.html#guide-s4']) {
        if (href.startsWith('mauviel')) await page.goto(root + href);
        else await section.locator('a[href="' + href + '"]').click();
        await expect(page).toHaveURL(root + href);
        await page.locator('a[href="' + answer + '"]').click();
        await expect(page).toHaveURL(root + answer);
        await expect(section).toBeVisible();
      }
    });
  });
}
