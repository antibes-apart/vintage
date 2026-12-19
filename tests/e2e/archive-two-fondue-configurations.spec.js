'use strict';
const {test,expect}=require('@playwright/test');
const slugs=['blue-fondue-pot-and-ribbed-plate-on-shared-base','orange-fondue-pot-with-scalloped-ring-and-domed-cover'];
for(const lang of ['en','fr']) test(lang+' fondue examples open from their archive gallery without JavaScript',async({browser,baseURL},info)=>{
 const context=await browser.newContext({baseURL,viewport:info.project.use.viewport,javaScriptEnabled:false});
 const root='/'+lang+'/archive/';
 try{
  const page=await context.newPage();
  for(const slug of slugs){
   await page.goto(root+'#archive-fondue-sets');
   const section=page.locator('#archive-fondue-sets');
   const gallery=section.locator('#browse-archive-fondue-sets');
   await gallery.locator('summary').click();
   await gallery.locator('a.item-card[href="'+slug+'.html"]').click();
   await expect(page).toHaveURL(new URL(root+slug+'.html',baseURL).href);
   await expect(page.locator('.archive-not-for-sale')).toBeVisible();
   await expect(page.locator('.gallery .thumbnails img')).toHaveCount(3);
   await page.locator('main a[href="./#archive-fondue-sets"]').first().click();
   await expect(page).toHaveURL(new URL(root+'#archive-fondue-sets',baseURL).href);
  }
 }finally{await context.close();}
});
