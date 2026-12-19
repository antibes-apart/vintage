'use strict';
const {test,expect}=require('@playwright/test');
const slug='red-square-ribbed-grill-with-side-loop-grips.html';
const parent='reference-vintage-grill-plates-and-pans.html';
for(const lang of ['en','fr']) test(lang+' grill archive links a reference-only specimen without JavaScript',async({browser,baseURL},info)=>{
 const context=await browser.newContext({baseURL,viewport:info.project.use.viewport,javaScriptEnabled:false});
 const root='/'+lang+'/archive/';
 try{
  const page=await context.newPage();
  await page.goto(root+parent);
  await page.locator('main a[href="'+slug+'"]').first().click();
  await expect(page).toHaveURL(new URL(root+slug,baseURL).href);
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  await expect(page.locator('.gallery .thumbnails img')).toHaveCount(3);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+root+slug);
  await page.locator('main a[href="'+parent+'"]').first().click();
  await expect(page).toHaveURL(new URL(root+parent,baseURL).href);
 }finally{await context.close();}
});
