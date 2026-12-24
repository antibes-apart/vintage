'use strict';
const {test,expect}=require('@playwright/test'),path=require('node:path');
const rows=require('../support/cc-archive-eleven-observed-lots.json');
for(const javaScriptEnabled of [true,false]){
 test.describe('eleven observed archive lots (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
  test.use({javaScriptEnabled});
  for(const l of ['en','fr'])test(l+' visits and returns from new archive-only references',async({page,baseURL})=>{
   test.setTimeout(150000);
   await page.route('https://cookandcollect.eu/img/archive-specimens/**/*.webp',route=>{
    const a=new URL(route.request().url()).pathname;
    return route.fulfill({path:path.join(__dirname,'../..',a.slice(1)),contentType:'image/webp'});
   });
   const root='/'+l+'/archive/';
   for(const [slug,[owner,back,,,count]] of Object.entries(rows)){
    const initial=new URL(owner,new URL(root,baseURL)).href;
    await page.goto(initial);
    const link=page.locator('main a[href="'+slug+'.html"]').first();
    const details=link.locator('xpath=ancestor::details[1]');
    if(await details.count()&&await details.getAttribute('open')===null)await details.locator(':scope > summary').click();
    await link.click();
    await expect(page).toHaveURL(new URL(root+slug+'.html',baseURL).href);
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await expect(page.locator('.gallery .thumbnails img')).toHaveCount(count);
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
