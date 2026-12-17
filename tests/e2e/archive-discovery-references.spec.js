'use strict';
const {test,expect}=require('@playwright/test');
for(const l of ['en','fr'])test(l+' native archive photo directory and pictured Champagne evidence have real destinations',async({page})=>{
 await page.goto('/'+l+'/archive/');
 await page.locator('#other > summary').click();
 await page.locator('#cc-other-photo-directory > summary').click();
 const d=page.locator('#cc-other-photo-directory');
 await expect(d.locator('img')).toHaveCount(7);
 const img=d.locator('img').first();await img.scrollIntoViewIfNeeded();
 await expect.poll(()=>img.evaluate(x=>x.complete&&x.naturalWidth>0)).toBeTruthy();
 await d.locator('a').first().click();
 await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 await page.goto('/'+l+'/archive/reflective-bucket-with-a-raised-interior-partition-0e61442058.html');
 await page.locator('a[href="index.html#cc-pommery-bucket-basin"]').click();
 await expect(page.locator('#cc-pommery-bucket-basin')).toBeVisible();
});
