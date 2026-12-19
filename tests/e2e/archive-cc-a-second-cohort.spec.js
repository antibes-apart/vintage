'use strict';
const {test,expect}=require('@playwright/test');
const journeys=[
 ['two-green-openwork-pieces-with-a-handle-and-an-oval-ring','./','#other'],
 ['square-decorated-panels-in-different-metal-frames','./','#other'],
 ['tall-black-pouring-vessel-with-separate-round-inserts','./','#other'],
 ['three-yellow-lidded-dishes-with-stem-shaped-grips','reference-archive-baking-serving-dishes.html',''],
 ['pale-dotted-bowl-with-an-open-ended-handle','./','#other']
];
for(const l of ['fr','en'])test(l+' the expanded source cohort opens from the exact archive owners without JavaScript',async({browser,baseURL},info)=>{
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
