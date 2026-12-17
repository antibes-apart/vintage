'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr']){
 test(lang+' archive storage comparison links to the correct original specimen and back',async({page})=>{
  await page.goto('/'+lang+'/archive/#cc-nested-storage');
  const section=page.locator('#cc-nested-storage');
  await expect(section.locator('img')).toHaveCount(2);
  await expect(page.locator('#cc-serving-sets')).toHaveCount(1);
  await section.locator('a[href*="nesting-group"]').click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  await page.locator('a[href="./#cc-nested-storage"]').click();
  await expect(section).toBeVisible();
 });
 test(lang+' decorative guide shows three distinct photographed views and an archive link',async({page})=>{
  await page.goto('/'+lang+'/guides/french-design-decorative-objects.html#cc-corkscrew-photo-check');
  const section=page.locator('#cc-corkscrew-photo-check');
  await expect(section.locator('img')).toHaveCount(3);
  const close=section.locator('img').nth(1);
  await close.scrollIntoViewIfNeeded();
  await expect.poll(()=>close.evaluate(img=>img.complete&&img.naturalWidth>0)).toBeTruthy();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  await section.getByRole('link').click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 });
}
