const {test, expect} = require('@playwright/test');

for (const locale of ['en','fr']) {
  test('regular catalogue to documented archive comparison in ' + locale, async ({page}) => {
    const shapeCase = [
      ['vintage-nomar-cast-iron-cocotte-rare-french-enamel','oval','cc-cocotte-shape-compare'],
      ['vintage-nomar-cast-iron-cocotte-rare-round-french-','round','cc-cocotte-shape-compare'],
      ['large-vintage-le-creuset-baking-dish-36-white-enam','oval','']
    ];
    for (const [id,shape,fragment] of shapeCase) {
      await page.goto('/' + locale + '/collection/' + id + '.html');
      await expect(page.locator('[data-enquiry="purchase"]')).toBeVisible();
      await expect(page.locator('[data-enquiry="offer"]')).toBeVisible();
      const link = page.locator('[data-cc-shape-context] a');
      await expect(link).toHaveAttribute('href','../archive/vintage-' + shape + '-cookware.html' + (fragment ? '#' + fragment : ''));
      await link.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('main[data-shape-collection="' + shape + '"]')).toBeVisible();
      await expect(page.locator('.archive-hub-banner')).toBeVisible();
      if (fragment) {
        expect(new URL(page.url()).hash).toBe('#' + fragment);
        await expect(page.locator('#' + fragment + ' li a')).toHaveCount(2);
      }
    }
    await page.goto('/' + locale + '/collection/rare-vintage-le-creuset-fish-baking-dish-enameled-.html');
    await expect(page.locator('[data-cc-shape-context]')).toHaveCount(0);
    await expect(page.locator('[data-similar-piece-enquiry]')).toHaveCount(1);
  });
}
