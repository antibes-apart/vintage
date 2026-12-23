'use strict';
const {test,expect}=require('@playwright/test'),path=require('node:path');
const rows=require('../support/cc-archive-four-number-mark-lots.json');
for(const javaScriptEnabled of [true,false]){
 test.describe('four number-mark archive lots (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
  test.use({javaScriptEnabled});
  for(const l of ['en','fr'])test(l+' visits four distinct archive-only references and returns to their owners',async({page,baseURL})=>{
   test.setTimeout(90000);
   await page.route('https://cookandcollect.eu/img/archive-specimens/**/*.webp',route=>{
    const a=new URL(route.request().url()).pathname;
    return route.fulfill({path:path.join(__dirname,'../..',a.slice(1)),contentType:'image/webp'});
   });
   const root='/'+l+'/archive/';
   for(const [slug,[owner,back,section]] of Object.entries(rows)){
    const initial=new URL(owner,new URL(root,baseURL)).href;
    await page.goto(initial);
    const area=page.locator(section);
    if(section!=='main'&&await area.getAttribute('open')===null)await area.locator(':scope > summary').click();
    await area.locator('a[href="'+slug+'.html"]').first().click();
    await expect(page).toHaveURL(new URL(root+slug+'.html',baseURL).href);
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await expect(page.locator('.gallery .thumbnails img')).toHaveCount(4);
    const cover=page.locator('#mainImage');await cover.scrollIntoViewIfNeeded();
    await expect.poll(()=>cover.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    for(const thumb of await page.locator('.gallery .thumbnails img').all()){
     await thumb.scrollIntoViewIfNeeded();await expect.poll(()=>thumb.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    }
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+root+slug+'.html');
    await expect(page.locator('link[hreflang="'+(l==='fr'?'en':'fr')+'"]')).toHaveAttribute('href','https://cookandcollect.eu/'+(l==='fr'?'en':'fr')+'/archive/'+slug+'.html');
    await page.locator('main a[href="'+back+'"]').first().click();await expect(page).toHaveURL(new URL(back,new URL(root,baseURL)).href);
   }
  });
 });
}
