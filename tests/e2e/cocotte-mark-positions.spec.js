'use strict';
const {test,expect} = require('@playwright/test');

for(const lang of ['fr','en']) for(const javaScriptEnabled of [true,false]){
  test.describe(`Cocotte mark positions · ${lang} · JS ${javaScriptEnabled}`,()=>{
    test.use({javaScriptEnabled});
    test('open the four photographs from step two and distinguish the marked parts',async({page})=>{
      await page.route('https://**/*',route=>route.abort());
      await page.goto('/'+lang+'/guides/le-creuset-dating-guide.html#dating-step-2');
      await page.locator('#dating-step-2 [data-mark-positions] a').click();
      const comparison=page.locator('#cc-cocotte-mark-positions');
      await expect(comparison.locator('article h3')).toHaveText(['LE CREUSET','26','26','12']);
      for(const img of await comparison.locator('img').all()){
        await img.scrollIntoViewIfNeeded();
        await expect.poll(()=>img.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      const red=page.locator('#cc-photo-mark-provenance-ring-base-26');
      await red.locator('a[href$="#cc-archive-recorded-markings"]').click();
      const record=page.locator('#cc-archive-recorded-markings');
      await expect(record.locator('a[href*="cc-photo-mark-provenance-"]')).toHaveCount(2);
      await record.locator('a[href$="-red-lid-26"]').click();
      await expect(page).toHaveURL(/#cc-photo-mark-provenance-red-lid-26$/);
      if(javaScriptEnabled){
        const finder=page.locator('#cc-archive-finder');
        await finder.locator('#cc-archive-marks').check();
        await finder.locator('#cc-archive-query').fill('12');
        await finder.locator('#cc-archive-mark-part').selectOption('lid');
        const amber=finder.locator('li a[href*="oval-amber-cocotte-with-cousances-12-lid-mark"]');
        await expect(amber).toBeVisible();
        await finder.locator('#cc-archive-mark-part').selectOption('underside');
        await expect(amber).toHaveCount(0);
      }
    });
  });
}
