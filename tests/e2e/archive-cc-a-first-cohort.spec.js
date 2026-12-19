'use strict';
const {test,expect}=require('@playwright/test');
const journeys=[
 ['red-floral-round-plates-with-pointed-serving-dish','reference-archive-baking-serving-dishes.html',''],
 ['pale-saucepan-with-dark-handle-and-opposed-rim-lips','./#archive-saucepans','#browse-archive-saucepans'],
 ['yellow-oval-oven-dish-with-dark-underside-and-no-projecting-grips','reference-archive-baking-serving-dishes.html',''],
 ['green-rounded-cocotte-with-recessed-knobless-lid','reference-archive-cocottes.html',''],
 ['pair-of-dark-table-mills-with-different-undersides','./','#other'],
];
for(const l of ['fr','en'])test(l+' the five new archive references open and return without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,javaScriptEnabled:false});
 const root='/'+l+'/archive/';
 try{
  const page=await ctx.newPage();
  for(const [slug,owner,details] of journeys){
   const target=new URL(owner,new URL(root,baseURL)).href;
   await page.goto(target);
   const area=page.locator(details||'main');
   if(details&&await area.getAttribute('open')===null)await area.locator(':scope > summary').click();
   await area.locator('a[href="'+slug+'.html"]').first().click();
   await expect(page).toHaveURL(new URL(root+slug+'.html',baseURL).href);
   await expect(page.locator('.archive-not-for-sale')).toBeVisible();
   await expect(page.locator('.gallery .thumbnails img')).toHaveCount(3);
   await page.locator('main a[href="'+owner+'"]').first().click();
   await expect(page).toHaveURL(target);
  }
 }finally{await ctx.close();}
});
