'use strict';
const {test,expect}=require('@playwright/test');
const path=require('node:path');
const m=require('../../scripts/pseo/archive-release/cocotte-letter-e.cjs');
for(const javaScriptEnabled of [true,false]){
 test.describe('Letter E evidence (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
 test.use({javaScriptEnabled});
 for(const l of ['en','fr'])test(l+' existing maker guide to exact E archive reference and back',async({page,baseURL})=>{
  await page.route('https://cookandcollect.eu/img/archive-specimens/**/*.webp',route=>route.fulfill({path:path.join(__dirname,'../..',new URL(route.request().url()).pathname.slice(1)),contentType:'image/webp'}));
  const guide='/'+l+'/'+m.guide;
  await page.goto(guide);
  const section=page.locator('#'+m.anchor);await expect(section).toContainText('LE CREUSET');
  const img=section.locator('img');await img.scrollIntoViewIfNeeded();
  await expect.poll(()=>img.evaluate(x=>x.complete&&x.naturalWidth===315)).toBe(true);
  await section.locator('a[href="../archive/'+m.specimen+'.html"]').click();
  await expect(page).toHaveURL(new URL('/'+l+'/archive/'+m.specimen+'.html',baseURL).href);
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  await expect(page.locator('.gallery .thumbnails img')).toHaveCount(5);
  for(const image of await page.locator('.gallery .thumbnails img').all()){
   await image.scrollIntoViewIfNeeded();await expect.poll(()=>image.evaluate(x=>x.complete&&x.naturalWidth>0)).toBe(true);
  }
  await page.locator('a[href="../'+m.guide+'#'+m.anchor+'"]').click();
  await expect(page).toHaveURL(new URL(guide+'#'+m.anchor,baseURL).href);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 });
 });
}
