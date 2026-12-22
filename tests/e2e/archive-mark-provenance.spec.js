'use strict';

const {test,expect}=require('@playwright/test');
const data=require('../../scripts/pseo/archive-release/mark-photo-provenance.json');
for(const l of ['fr','en']){
 test(l+' reads the literal, side and reference photo, then follows the exact reciprocal link without JavaScript',async({browser,baseURL},info)=>{
  const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
  const owner='/'+l+'/archive/';
  try{
   const p=await ctx.newPage();await p.goto(owner);
   for(const r of data.observations){
    const id='cc-photo-mark-provenance-'+r.id;
    const block=p.locator('#'+id);
    await expect(block.locator('h3')).toHaveText(r.text);
    await expect(block.locator('img')).toHaveAttribute('src',r.assets.find(a=>a.path.endsWith('-small.webp')).path);
    await block.locator('a[href="'+r.specimen+'.html#cc-archive-recorded-markings"]').click();
    await expect(p.locator('.archive-not-for-sale')).toBeVisible();
    await expect(p.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+owner+r.specimen+'.html');
    await p.locator('a[href="./#'+id+'"]').click();
    await expect(p).toHaveURL(new URL(owner+'#'+id,baseURL).href);
   }
   await expect(p.locator('#cc-photo-mark-provenance a[href="#cc-archive-mark-3332"]')).toBeVisible();
   await expect(p.locator("#cc-photo-mark-provenance a[href*=industriemuseum]")).toBeVisible();
  }finally{await ctx.close();}
 });
 test(l+' searches independently reviewed photo literals by the marked part and does not guess uncertain characters',async({page})=>{
  await page.goto('/'+l+'/archive/');
  const f=page.locator('#cc-archive-finder');
  await f.locator('#cc-archive-marks').check();
  await f.locator('#cc-archive-query').fill('le Creuset');
  await f.locator('#cc-archive-mark-part').selectOption('lid');
  const blue=f.locator('li a[href$="small-blue-vessel-with-le-creuset-lid-lettering-d4eb48b876.html#cc-archive-recorded-markings"]');
  await expect(blue).toBeVisible();
  await f.locator('#cc-archive-mark-part').selectOption('body');
  await expect(blue).toHaveCount(0);
  await f.locator('#cc-archive-query').fill('nomar');
  await f.locator('#cc-archive-mark-part').selectOption('underside');
  const amber=f.locator('li a[href$="rounded-amber-cocotte-with-brown-transition-and-pale-interior.html#cc-archive-recorded-markings"]');
  await expect(amber).toBeVisible();
  await f.locator('#cc-archive-mark-part').selectOption('lid');
  await expect(amber).toHaveCount(0);
  await f.locator('#cc-archive-query').fill('31?');
  await f.locator('#cc-archive-mark-part').selectOption('lid');
  await expect(f.locator('li')).toHaveCount(0);
 });
}
