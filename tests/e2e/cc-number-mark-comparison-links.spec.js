const {test, expect} = require('@playwright/test');
const rows = [
 ['four-orange-long-handled-pans-with-repeated-16-marks','archive-frying-pans','cc-frying-pan-base-compare'],
 ['oval-amber-cocotte-with-cousances-12-lid-mark','archive-cocottes','cc-cocotte-lid-compare'],
 ['red-round-cousances-cocotte-with-ring-base-and-26-lid','archive-cocottes','cc-cocotte-lid-compare'],
 ['tan-oval-cocotte-with-repeated-33-body-and-lid-marks','archive-cocottes','cc-cocotte-lid-compare'],
];
test.describe('Published number mark specimens: static comparison journeys',()=>{
 test.use({javaScriptEnabled:false});
 for(const locale of ['en','fr']) for(const [slug,owner,anchor] of rows){
  test(locale+': '+slug,async({page})=>{
   const specimen='/'+locale+'/archive/'+slug+'.html';
   const target='reference-'+owner+'.html';
   await page.goto(specimen);
   const comparison=page.locator('.archive-contextual-comparison');
   await expect(comparison.locator('a[href="'+target+'#'+anchor+'"]')).toHaveCount(1);
   await expect(comparison).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
   await comparison.locator('a[href="'+target+'#'+anchor+'"]').click();
   await expect(page).toHaveURL(new RegExp('/'+locale+'/archive/'+target+'#'+anchor+'$'));
   await expect(page.locator('#'+anchor)).toBeVisible();
   const back=page.locator('a[href="'+slug+'.html"]').first();
   await expect(back).toBeVisible();
   await back.click();
   await expect(page).toHaveURL(new RegExp(specimen+'$'));
  });
 }
});
