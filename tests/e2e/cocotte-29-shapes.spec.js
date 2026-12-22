'use strict';
const {test,expect}=require('@playwright/test');
const m=require('../../scripts/pseo/archive-release/cocotte-29-shapes.cjs');
for(const javaScriptEnabled of [true,false]){
 test.describe('Two different 29 forms (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
 test.use({javaScriptEnabled});
 for(const l of ['en','fr'])test(l+' existing comparison reads exact photos and both existing listing-return links',async({page,baseURL})=>{
  await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  const guide='/'+l+'/'+m.guide;
  await page.goto(guide);
  const section=page.locator('#'+m.anchor);
  await expect(section).toContainText('LE CREUSET · 29 · MADE IN FRANCE');
  const images=section.locator('img');await expect(images).toHaveCount(4);
  for(const img of await images.all()){
   await img.scrollIntoViewIfNeeded();
   await expect.poll(()=>img.evaluate(x=>x.complete&&x.naturalWidth===1200)).toBe(true);
  }
  for(const s of m.samples){
   await page.locator('#'+m.anchor+' a[href="../collection/'+s.id+'.html"]').click();
   await expect(page).toHaveURL(new URL('/'+l+'/collection/'+s.id+'.html',baseURL).href);
   await page.locator('a[href="../'+m.guide+'#'+m.anchor+'"]').click();
   await expect(page).toHaveURL(new URL(guide+'#'+m.anchor,baseURL).href);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 });
 });
}
