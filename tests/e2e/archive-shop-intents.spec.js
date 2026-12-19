'use strict';
const {test,expect}=require('@playwright/test');
const profiles=[
 ['measure-saucepan-footprint','vintage-le-creuset-enamel-saucepan-rare-floral-dai','7.jpg'],
 ['check-included-saucepan-lid','vintage-le-creuset-enzo-mari-saucepan-casserole-ra','cover.jpg']
];
const rack='lidded-saucepan-group-on-a-slotted-rack';
for(const l of ['fr','en'])test(l+' checks both archive shopping intents and the rack exclusion without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 const home='/'+l+'/archive/';
 try{
  const page=await ctx.newPage();
  for(const [scope,id,photo] of profiles){
   await page.goto(home);
   if(scope.startsWith('measure'))await page.locator('#browse-archive-saucepans > summary').click();
   const area=page.locator('#cc-shop-intent-'+scope);
   await expect(area).toBeVisible();
   await expect(area.locator('a.item-card')).toHaveCount(1);
   await expect(area.locator('img')).toHaveAttribute('src','../../items/'+id+'/'+photo);
   const card=area.locator('a.item-card');
   await expect(card).toHaveAttribute('href','../collection/'+id+'.html');
   await card.click();
   await expect(page).toHaveURL(new URL('/'+l+'/collection/'+id+'.html',baseURL).href);
   await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu/'+l+'/collection/'+id+'.html');
   const ld=(await page.locator('script[type="application/ld+json"]').allTextContents()).map(JSON.parse);
   expect(ld.find(o=>o['@type']==='Product')?.offers?.availability).toBe('https://schema.org/InStock');
  }
  await page.goto(home+rack+'.html');
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  await expect(page.locator('.archive-available')).toHaveCount(0);
 }finally{await ctx.close();}
});
