'use strict';
const {test,expect} = require('@playwright/test');
const [group] = require('../../scripts/pseo/shop-visual-comparisons.json');

for (const lang of ['en','fr']) for (const javaScriptEnabled of [true,false]) {
  test.describe(`Doufeu lids · ${lang} · JS ${javaScriptEnabled}`, () => {
    test.use({javaScriptEnabled});
    test('follow the brown lid through the model guide to the orange and sold blue examples',async ({page}) => {
      await page.route('https://**/*',route => route.abort());
      const [orange,brown,blue] = group.items;
      const route = row => '/'+lang+'/collection/'+row.id+'.html';
      const panel = page.locator('#doufeu-lid-views');
      async function inspect(row) {
        await expect(panel).toContainText(row.inspection[lang]);
        await expect(panel.locator('img')).toHaveCount(2);
        for (const img of await panel.locator('img').all()) {
          await img.scrollIntoViewIfNeeded();
          await expect.poll(() => img.evaluate(el=>el.naturalWidth)).toBe(1200);
        }
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      }
      await page.goto(route(brown));
      await inspect(brown);
      await page.locator('a[href$="#doufeu-water-lid"]').click();
      const guide=page.locator('#doufeu-water-lid');
      await expect(guide).toContainText(lang==='fr'?'réserve d’eau':'water well');
      await guide.locator('a[href$="#'+group.id+'"]').click();
      const comparison=page.locator('#'+group.id);
      for(const row of [orange,blue]){
        await comparison.locator('a[href$="'+row.id+'.html#doufeu-lid-views"]').click();
        await expect(page).toHaveURL(route(row)+'#doufeu-lid-views');
        await inspect(row);
        if(row===orange){
          await expect(page.locator('#cc-item-buyer-checks')).toHaveCount(1);
          await page.goBack();
        }
      }
      await expect(page.locator('.sold-badge').first()).toHaveText(lang==='fr'?'Vendu':'Sold');
      await expect(page.locator('#enquire,#offer')).toHaveCount(0);
    });
  });
}
