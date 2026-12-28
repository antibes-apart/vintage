'use strict';
const {test,expect}=require('@playwright/test');
const {specimen,item,guide,anchor,photos}=require('../../scripts/pseo/archive-release/cousances-ac-20-component-evidence.cjs');

for(const lang of ['en','fr'])for(const javaScriptEnabled of [true,false]){
 test.describe('André Cousances A/C 20 reference '+lang+' JS '+(javaScriptEnabled?'on':'off'),()=>{
  test.use({javaScriptEnabled});
  test('sold pot leads to the exact component comparison and back without a purchase action',async({page,baseURL})=>{
   const productURL='/'+lang+'/'+item,guideURL='/'+lang+'/'+guide;
   await page.goto(productURL);
   await expect(page.locator('body')).toHaveAttribute('data-item-status','sold');
   await expect(page.locator('body')).toHaveAttribute('data-purchasable','false');
   await expect(page.locator('[data-enquiry="purchase"],[data-enquiry="offer"]')).toHaveCount(0);
   const detail=page.locator('#'+anchor+'-product');
   await expect(detail).toBeVisible();
   await expect(detail).toContainText('20 cm');
   for(const [file] of Object.values(photos))await expect(detail.locator('a[href="../../items/'+specimen+'/'+file+'"]')).toHaveCount(1);
   await detail.locator('a[href="../'+guide+'#'+anchor+'"]').click();
   await expect(page).toHaveURL(new URL(guideURL+'#'+anchor,baseURL).href);
   const comparison=page.locator('#'+anchor);
   if(await comparison.getAttribute('open')===null)await comparison.locator('summary').click();
   await expect(comparison).toHaveAttribute('open','');
   await expect(comparison.locator('img')).toHaveCount(2);
   for(const im of await comparison.locator('img').all()){
    await im.scrollIntoViewIfNeeded();
    await expect.poll(()=>im.evaluate(x=>x.complete&&x.naturalWidth>0)).toBe(true);
   }
   await comparison.locator('a[href="../'+item+'"]').click();
   await expect(page).toHaveURL(new URL(productURL,baseURL).href);
   await expect(page.locator('body')).toHaveAttribute('data-purchasable','false');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
 });
}
