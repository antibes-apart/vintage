'use strict';
const {test,expect}=require('@playwright/test');
const {products,anchor}=require('../../scripts/pseo/archive-release/saucepan-forms.cjs');

for(const lang of ['en','fr']) for(const javaScriptEnabled of [true,false]){
  test.describe(`Saucepan forms · ${lang} · JS ${javaScriptEnabled}`,()=>{
    test.use({javaScriptEnabled});
    test('open the shape comparison from each saucepan and return from both archive records',async({page})=>{
      test.setTimeout(60000);
      await page.route('https://**/*',route=>route.abort());
      const panel=page.locator('#'+anchor);
      const returnLink=page.locator('[data-saucepan-forms] a[href$="#'+anchor+'"]');
      const {items}=await (await page.request.get('/manifest.json')).json();
      const eligible=products.filter(row=>items.some(x=>x.id===row.id&&!x.sold&&x.directSale&&!x.curated));
      await page.goto('/'+lang+'/archive/#archive-saucepans');
      await page.locator('#archive-saucepans a[href="#'+anchor+'"]').click();
      await expect(panel).toBeVisible();
      for(const row of eligible){
        await panel.locator('a[href$="/'+row.id+'.html"]').click();
        await expect(page.locator('[data-saucepan-forms]')).toContainText(row[lang].note);
        await returnLink.click();
        await expect(page).toHaveURL('/'+lang+'/archive/#'+anchor);
      }
      await expect(panel.locator('img')).toHaveCount(eligible.length*2);
      for(const image of await panel.locator('img').all()){
        await image.scrollIntoViewIfNeeded();
        await expect.poll(()=>image.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      for(const id of ['mainImage','cc-archive-recorded-markings']){
        await panel.locator('a[href$="#'+id+'"]').click();
        await expect(page.locator('#'+id)).toBeAttached();
        await expect(page.locator('.archive-not-for-sale')).toBeVisible();
        await page.locator('a[href="./#'+anchor+'"]').click();
        await expect(panel).toContainText('MADE IN FRANCE COUSANCES 14');
      }
    });
  });
}
