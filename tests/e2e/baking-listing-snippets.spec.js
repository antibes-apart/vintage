'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr'])test(lang+' paired baking reference pages have distinct visible headings and keep their comparison link',async({page})=>{
 const pair=[
  ['baking-dish-listed-ref-29-e2d82102fa',lang==='fr'?'anses claires':'pale handles'],
  ['baking-dish-listed-ref-29-e825a23d1c',lang==='fr'?'anses jaunes':'yellow handles']
 ];
 for(const [slug,phrase] of pair){
  const uri='/'+lang+'/archive/'+slug+'.html';
  await page.goto(uri);
  await expect(page.locator('h1')).toContainText(phrase);
  await expect(page).toHaveTitle(new RegExp(phrase));
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+uri);
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  await page.locator('main a[href$="#cc-baking-listed-reference-views"]').click();
  await expect(page.locator('#cc-baking-listed-reference-views')).toBeVisible();
 }
});
