'use strict';
const {test,expect}=require('@playwright/test');
for(const l of ['en','fr'])test(l+' exact archive reference leads to the checklist seller-message section',async({page})=>{
 await page.goto('/'+l+'/archive/reference-archive-cocottes.html');
 await page.locator('a[href="../guides/vintage-cocotte-photo-checklist.html#cc-cocotte-photo-message"]').click();
 await expect(page.locator('#cc-cocotte-photo-message')).toBeVisible();
 await expect(page).toHaveURL(/#cc-cocotte-photo-message$/);
 await page.locator('a[href="../archive/reference-archive-cocottes.html#cc-cocotte-photo-lookup"]').click();
 await expect(page.locator('#cc-cocotte-photo-lookup')).toBeVisible();
});
