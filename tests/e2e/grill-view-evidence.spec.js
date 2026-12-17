'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr'])test(lang+' grill surfaces are paired and both archived instances are navigable',async({page})=>{
 const route='/'+lang+'/archive/reference-vintage-grill-plates-and-pans.html';
 await page.goto(route+'#cc-grill-top-underside');
 const block=page.locator('#cc-grill-top-underside');
 await expect(page.locator('#cc-grill-compare')).toHaveCount(1);
 const photos=block.locator('img');
 await expect(photos).toHaveCount(3);
 for(const img of await photos.all()){
  await img.scrollIntoViewIfNeeded();
  await expect.poll(()=>img.evaluate(x=>x.naturalWidth)).toBeGreaterThan(0);
 }
 const top=block.locator('[data-grill-view=plate-top] a'), underside=block.locator('[data-grill-view=plate-underside] a');
 expect(await top.getAttribute('href')).toBe(await underside.getAttribute('href'));
 await top.click();
 await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 await page.locator('a[href$="#cc-grill-top-underside"]').click();
 await expect(page).toHaveURL(new RegExp(route+'#cc-grill-top-underside'));
 await block.locator('[data-grill-view=separate-wire-rack] a').click();
 await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
