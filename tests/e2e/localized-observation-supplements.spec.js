'use strict';
const {test,expect}=require('@playwright/test');
const {groups}=require('../../scripts/pseo/archive-release/localized-observation-supplements.json');
for(const g of groups){
const id='cc-localized-observation-'+g.id;
for(const javaScriptEnabled of [true,false]){
 test.describe(g.id+' (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
  test.use({javaScriptEnabled});
  test('native guide opens both exact examples and returns from EN/FR source photographs',async({page,baseURL})=>{
   await page.goto(g.owner);
   await expect(page.locator('html')).toHaveAttribute('lang',g.locale);
   await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+g.owner);
   await expect(page.locator('link[rel="alternate"]')).toHaveCount(0);
   const detail=page.locator('#'+id);
   await expect(detail).not.toHaveAttribute('open','');
   await page.locator('a[href="#'+id+'"]').click();
   if(await detail.getAttribute('open')===null)await detail.locator('summary').click();
   await expect(detail).toHaveAttribute('open','');
   await expect(detail.locator('img')).toHaveCount(4);
   for(const e of g.examples){
    const href='/'+(g.locale==='fr'?'fr':'en')+'/archive/'+e.source.slug+'.html';
    const card=detail.locator('section').filter({has:page.locator('a[href="'+href+'"]')});
    await expect(card).toHaveCount(1);
    for(const im of await card.locator('img').all()){
     await im.scrollIntoViewIfNeeded();
     await expect.poll(()=>im.evaluate(x=>x.complete&&x.naturalWidth>0)).toBe(true);
    }
    await card.locator('a[href="'+href+'"]').click();
    await expect(page).toHaveURL(new URL(href,baseURL).href);
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await page.locator('#'+id+'-back a').click();
    await expect(page).toHaveURL(new URL(g.owner+'#'+id,baseURL).href);
    if(await detail.getAttribute('open')===null)await detail.locator('summary').click();
    await expect(detail).toHaveAttribute('open','');
    await page.goto('/'+(g.locale==='fr'?'en':'fr')+'/archive/'+e.source.slug+'.html');
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await page.locator('#'+id+'-back a').click();
    await expect(page).toHaveURL(new URL(g.owner+'#'+id,baseURL).href);
    if(await detail.getAttribute('open')===null)await detail.locator('summary').click();
    await expect(detail).toHaveAttribute('open','');
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
 });
}
}
