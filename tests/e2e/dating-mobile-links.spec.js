const {test, expect} = require('@playwright/test');

for (const lang of ['en', 'fr']) {
  test(lang + ' dating shortcuts fit near the top and reach useful existing URLs', async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    const guide = '/' + lang + '/guides/le-creuset-dating-guide.html';
    await page.goto(guide);
    const links = page.locator('[data-dating-quick-links] a');
    await expect(links).toHaveCount(2);
    for (const link of await links.all()) {
      await expect(link).toBeVisible();
      const bounds = await link.boundingBox();
      expect(bounds.y + bounds.height).toBeLessThan(1688);
    }
    const preview = await page.locator('[data-cc-cro-pilot]').count();
    if (preview) {
      const shop = page.locator('[data-cc-cro-fallback]');
      const shopPath = lang === 'fr' ? '/fr/' : '/';
      await expect(shop).toHaveAttribute('href', shopPath);
      await shop.click();
      await expect(page).toHaveURL(new URL(shopPath, page.url()).href);
      await page.goto(guide);
      const archive = page.locator('[data-dating-quick-links] a:not([data-cc-cro-fallback])');
      const archivePath = '/' + lang + '/archive/reference-archive-cocottes.html#cc-cocotte-lid-compare';
      await expect(archive).toHaveAttribute('href', archivePath);
      await archive.click();
      await expect(page).toHaveURL(new URL(archivePath, page.url()).href);
      await expect(page.locator('#cc-cocotte-lid-compare')).toBeVisible();
    } else {
      const stockHref = await links.nth(1).getAttribute('href');
      await links.nth(1).click();
      await expect(page.locator('h2.shop-available-heading')).toHaveAttribute('id', stockHref.split('#')[1]);
    }
  });
}
