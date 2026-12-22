'use strict';
const {test,expect}=require('@playwright/test');
const nl='/nl/guides/cousances-doufeu.html';
for(const js of [true,false]){
 test.describe('Dutch Doufeu evidence '+(js?'with JS':'without JS'),()=>{
  test.use({javaScriptEnabled:js});
  test('reference photo triptych and outgoing archive comparison work on desktop and mobile',async({page})=>{
   await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   await page.goto(nl);
   await expect(page.locator('html')).toHaveAttribute('lang','nl');
   await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+nl);
   const region=page.locator('#doufeu-kenmerken-op-fotos');
   await expect(region).toContainText('referentiestuk, niet te koop');
   await expect(region).toContainText('Twee gelijke nummers bewijzen niet');
   const imgs=region.locator('img');
   await expect(imgs).toHaveCount(3);
   for(const img of await imgs.all()){
    await img.scrollIntoViewIfNeeded();
    await expect.poll(()=>img.evaluate(x=>x.complete&&x.naturalWidth===465)).toBe(true);
    await expect(img).toHaveAttribute('alt',/.+/);
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await region.locator('a[href="/en/archive/reference-archive-cocottes.html#cc-cocotte-lid-compare"]').click();
   await expect(page.locator('#cc-cocotte-lid-compare')).toBeVisible();
   expect(new URL(page.url()).hash).toBe('#cc-cocotte-lid-compare');
   await page.goBack();
   await page.locator('#doufeu-kenmerken-op-fotos a[href="/en/guides/european-enamelled-cast-iron-makers.html#cc-cocotte-number-locations"]').click();
   await expect(page.locator('#cc-cocotte-number-locations')).toBeVisible();
   expect(new URL(page.url()).hash).toBe('#cc-cocotte-number-locations');
  });
 });
}
