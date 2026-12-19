'use strict';
const {test,expect}=require('@playwright/test');
const coffee='coffee-service-with-yellow-floral-bands.html';
const warmer='red-oval-table-warmer-with-removable-scrollwork-top.html';
const warmers='reference-vintage-table-food-warmers.html';
for(const lang of ['en','fr']) test(lang+' recovered archive records are navigable and reference-only without JavaScript',async({browser,baseURL},info)=>{
 const viewport=info.project.use.viewport;
 const context=await browser.newContext({baseURL,viewport,javaScriptEnabled:false});
 const root='/'+lang+'/archive/';
 try{
  const page=await context.newPage();
  await page.goto(root);
  for(const [via,target,count] of [['',coffee,3],[warmers,warmer,4]]){
   await page.goto(root+via);
   const owner=via ? page.locator('main') : page.locator('#photographed-tea-coffee-services');
   const item=owner.locator('a[href="'+target+'"]').first();
   if(!await item.isVisible()) await owner.locator('summary').first().click();
   await item.click();
   await expect(page).toHaveURL(new URL(root+target,baseURL).href);
   await expect(page.locator('.archive-not-for-sale')).toBeVisible();
   await expect(page.locator('.gallery .thumbnails img')).toHaveCount(count);
   await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+root+target);
  }
  await page.locator('a[href="'+warmers+'"]').first().click();
  await expect(page).toHaveURL(new URL(root+warmers,baseURL).href);
 }finally{await context.close();}
});
