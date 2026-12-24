'use strict';
const {test,expect}=require('@playwright/test');
const {groups}=require('../../scripts/pseo/archive-release/archive-observation-bridges.json');
for(const javaScriptEnabled of [true,false]){
 test.describe('reviewed archive observation bridges (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
  test.use({javaScriptEnabled});
  for(const lang of ['en','fr'])test(lang+' follows every evidence anchor to the pictured reference and returns',async({page,baseURL})=>{
   test.setTimeout(180000);
   for(const g of groups){
    const owner='/'+lang+'/'+g.owner,canonical=owner.endsWith('/archive/index.html')?owner.slice(0,-10):owner;
    const id='cc-observation-bridge-'+g.id;
    await page.goto(owner+'#'+g.anchor);
    const anchor=page.locator('#'+g.anchor+' a[href="#'+id+'"]');
    await expect(anchor).toHaveCount(1);
    const detail=page.locator('#'+id);await expect(detail).toBeVisible();
    await expect(detail).not.toHaveAttribute('open','');
    await anchor.click();await expect(detail).toBeVisible();
    if(await detail.getAttribute('open')===null)await detail.locator('summary').click();
    await expect(detail).toHaveAttribute('open','');
    for(const s of g.members){
     const target='/'+lang+'/archive/'+s.slug+'.html';
     const card=page.locator('#'+id+' article').filter({has:page.locator('h3 a[href="'+target+'"]')});
     await expect(card).toHaveCount(1);
     for(const img of await card.locator('img').all()){
      await img.scrollIntoViewIfNeeded();
      await expect.poll(()=>img.evaluate(x=>x.complete&&x.naturalWidth>0)).toBe(true);
     }
     await card.locator('h3 a').click();
     await expect(page).toHaveURL(new URL(target,baseURL).href);
     await expect(page.locator('.archive-not-for-sale')).toBeVisible();
     const back=page.locator('#'+id+'-back a');
     await expect(back).toHaveAttribute('href',canonical+'#'+id);
     await back.click();
     await expect(detail).toBeVisible();
     if(await detail.getAttribute('open')===null)await detail.locator('summary').click();
     await expect(detail).toHaveAttribute('open','');
     await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+canonical);
    }
   }
  });
 });
}
