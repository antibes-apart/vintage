'use strict';
const {test,expect}=require('@playwright/test');
const path=require('node:path');
const rows=require('../support/cc-next60-recovered-three.json');
for(const javaScriptEnabled of [true,false]){
 test.describe('fresh archive cohort (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
  test.use({javaScriptEnabled});
  for(const l of ['en','fr'])test(l+' reaches three recovered distinct archive references from their actual owners',async({page,baseURL})=>{
   await page.route('https://cookandcollect.eu/img/archive-specimens/**/*.webp',route=>{
    const asset=new URL(route.request().url()).pathname;
    return route.fulfill({path:path.join(__dirname,'../..',asset.slice(1)),contentType:'image/webp'});
   });
   const root='/'+l+'/archive/';
   for(const [slug,[owner,details,count]] of Object.entries(rows)){
    const initial=new URL(owner,new URL(root,baseURL)).href;
    await page.goto(initial);
    const area=page.locator(details||'main');
    if(details&&await area.getAttribute('open')===null)await area.locator(':scope > summary').click();
    await area.locator('a[href="'+slug+'.html"]').first().click();
    await expect(page).toHaveURL(new URL(root+slug+'.html',baseURL).href);
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await expect(page.locator('.gallery .thumbnails img')).toHaveCount(count);
    const cover=page.locator('#mainImage');await cover.scrollIntoViewIfNeeded();
    await expect(cover).toBeVisible();
    await expect.poll(()=>cover.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+root+slug+'.html');
    await expect(page.locator('link[hreflang="'+(l==='fr'?'en':'fr')+'"]')).toHaveAttribute('href','https://cookandcollect.eu/'+(l==='fr'?'en':'fr')+'/archive/'+slug+'.html');
    await page.locator('main a[href="'+owner+'"]').first().click();
    await expect(page).toHaveURL(initial);
   }
  });
 });
}
