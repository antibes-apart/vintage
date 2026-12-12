const {test, expect} = require('@playwright/test');

for (const lang of ['en', 'fr']) {
  test(lang + ' dating shortcuts fit near the top and reach useful existing URLs', async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await page.goto('/' + lang + '/guides/le-creuset-dating-guide.html');
    const links = page.locator('[data-dating-quick-links] a');
    await expect(links).toHaveCount(2);
    for (const link of await links.all()) {
      await expect(link).toBeVisible();
      const bounds = await link.boundingBox();
      expect(bounds.y + bounds.height).toBeLessThan(1688);
    }
    const stockHref = await links.nth(1).getAttribute('href');
    await links.nth(1).click();
    await expect(page.locator('h2.shop-available-heading')).toHaveAttribute('id', stockHref.split('#')[1]);
  });
}
