'use strict';
const {test,expect}=require('@playwright/test');
const {profiles:[profile]}=require('../../scripts/pseo/archive-release/collector-photo-requests.json');
for(const l of ['fr','en'])test(l+' visits the four exact photo angles and returns to their illustrated rows without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 const root='/'+l+'/archive/', id='cc-photo-'+profile.id;
 try{
  const page=await ctx.newPage();
  await page.goto(root);
  await page.locator('a[href="#'+id+'"]').click();
  await expect(page).toHaveURL(new URL(root+'#'+id,baseURL).href);
  const section=page.locator('#'+id);
  await expect(section.locator('article')).toHaveCount(4);
  for(const row of profile.specimens){
   const cid=id+'-'+row.feature, card=section.locator('#'+cid);
   await expect(card).toBeVisible();
   await expect(card.locator('img')).toHaveAttribute('src',row.asset.path);
   await expect(card.getByText(row.request[l],{exact:true})).toBeVisible();
   await card.locator('a[href="'+row.specimen+'.html"]').click();
   await expect(page).toHaveURL(new URL(root+row.specimen+'.html',baseURL).href);
   await expect(page.locator('.archive-not-for-sale')).toBeVisible();
   await page.locator('main a[href="./#'+cid+'"]').click();
   await expect(page).toHaveURL(new URL(root+'#'+cid,baseURL).href);
   await expect(card).toBeVisible();
  }
 }finally{await ctx.close();}
});
