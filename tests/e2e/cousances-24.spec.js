'use strict';
const {test, expect} = require('@playwright/test');
const pair = require('../../scripts/pseo/size-guides-fr.json')[0].specimens;

for (const code of ['fr','en']) for (const javaScriptEnabled of [true,false]) {
  test.describe(`Cousances 24 · ${code} · JS ${javaScriptEnabled}`, () => {
    test.use({javaScriptEnabled});
    test('compare both rim photographs from the listing and follow the reference', async ({page}) => {
      const route = row => '/' + code + '/collection/' + row.id + '.html';
      const comparison = code === 'fr' ? '../guides/cocotte-cousances-24-dimensions.html'
        : '../shop/vintage-cousances.html#compare-cousances-24';
      await page.route('https://**/*', route => route.abort());
      await page.goto(route(pair[0]));
      const {items} = await (await page.request.get('/manifest.json')).json();
      if (code === 'en' && !pair.every(row => items.some(item => item.id === row.id &&
        !item.curated && !item.sold && item.directSale && !item.reserved))) {
        await expect(page.locator('a[href="'+comparison+'"]')).toHaveCount(0);
        return;
      }
      for (const row of pair) {
        const box = page.locator('#mark-and-measurement');
        await expect(box).toContainText('24–25 cm');
        await expect(box.locator('p').first()).toContainText(row.surface === 'lid'
          ? (code === 'fr' ? 'sous le couvercle' : 'under the lid')
          : (code === 'fr' ? 'sous la cuve' : 'underside of the pot'));
        await expect(box.locator('a')).toHaveCount(2);
        for (const [file] of [row.markPhoto,row.tapePhoto]) {
          const image = box.locator('a[href$="/'+row.id+'/'+file+'"]');
          await expect(image).toBeVisible();
          expect((await page.request.get('/items/'+row.id+'/'+file)).ok()).toBeTruthy();
        }
        await page.locator('a[href="'+comparison+'"]').click();
        const section = page.locator(code === 'fr' ? '.size-samples' : '#compare-cousances-24');
        await expect(section).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        if (row === pair[0]) {
          const links = code === 'fr' ? page.locator('.guide-piece-card') : section.locator('a');
          await links.and(page.locator('[href*="'+pair[1].id+'.html"]')).click();
        }
      }
      if (code === 'fr') {
        await page.locator('a[href*="grey-round-cousances-cocotte-with-ribbed"]').click();
        await expect(page.locator('main')).toContainText('non disponible à la vente');
      }
    });
  });
}
