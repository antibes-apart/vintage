'use strict';
const {test,expect}=require('@playwright/test');
const rows=require('../support/n01-cohort.json');
for(const l of ['fr','en'])test(l+' reaches the ten N01 distinct archive specimens and exact owner without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 const root='/'+l+'/archive/';
 try{
  const page=await ctx.newPage();
  for(const [slug,[owner,details]] of Object.entries(rows)){
   const initial=new URL(owner,new URL(root,baseURL)).href;
   await page.goto(initial);
   const area=page.locator(details||'main');
   if(details&&await area.getAttribute('open')===null)await area.locator(':scope > summary').click();
   await area.locator('a[href="'+slug+'.html"]').first().click();
   await expect(page).toHaveURL(new URL(root+slug+'.html',baseURL).href);
   await expect(page.locator('.archive-not-for-sale')).toBeVisible();
   await expect(page.locator('.gallery .thumbnails img')).toHaveCount(3);
   await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+root+slug+'.html');
   await expect(page.locator('link[hreflang="'+(l==='fr'?'en':'fr')+'"]')).toHaveAttribute('href','https://cookandcollect.eu/'+(l==='fr'?'en':'fr')+'/archive/'+slug+'.html');
   const reverse=owner;
   await page.locator('main a[href="'+reverse+'"]').first().click();
   await expect(page).toHaveURL(reverse.includes('#')?new URL(reverse,initial).href:initial);
  }
 }finally{await ctx.close();}
});

