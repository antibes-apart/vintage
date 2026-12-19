'use strict';
const {test,expect}=require('@playwright/test');
const profiles=require('../../scripts/pseo/archive-release/archive-anatomy-profiles.json');
for(const l of ['fr','en'])test(l+' visits typed exact archive anatomy and its matching owner without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 const home='/'+l+'/archive/';
 try{
  const p=await ctx.newPage();
  for(const [owner,manifest] of Object.entries(profiles)){
   const route='reference-'+owner+'.html';
   await p.goto(home+route);
   for(const profile of manifest.profiles){
    const secId='cc-photo-'+profile.id;
    await p.locator('a[href="#'+secId+'"]').click();
    await expect(p.locator('#'+secId)).toBeVisible();
    for(const row of profile.specimens){
     const id=secId+'-'+row.feature;
     const tile=p.locator('#'+id);
     await expect(tile.locator('img')).toHaveAttribute('src',row.asset.path);
     await expect(tile.locator('img')).toHaveAttribute('alt',/\S/);
     await tile.locator('a[href="'+row.specimen+'.html"]').click();
     await expect(p.locator('.archive-not-for-sale')).toBeVisible();
     await expect(p.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+home+row.specimen+'.html');
     await p.locator('a[href="'+route+'#'+id+'"]').click();
     await expect(p).toHaveURL(new URL(home+route+'#'+id,baseURL).href);
    }
   }
  }
 }finally{await ctx.close();}
});
