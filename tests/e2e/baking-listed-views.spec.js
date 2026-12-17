'use strict';
const {test,expect}=require('@playwright/test');
for(const l of ['en','fr'])test(l+' underside-versus-interior examples reach an existing reference record and return',async({page})=>{
 const owner='/'+l+'/archive/reference-archive-baking-serving-dishes.html';
 const fragment='#cc-baking-listed-reference-views';
 await page.goto(owner+fragment);
 const comparison=page.locator(fragment);
 await expect(comparison.locator('img')).toHaveCount(4);
 await comparison.locator('a[href="baking-dish-listed-ref-25-64df806c39.html"]').click();
 await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 await page.locator('a[href="reference-archive-baking-serving-dishes.html'+fragment+'"]').click();
 await expect(comparison).toBeVisible();
});
