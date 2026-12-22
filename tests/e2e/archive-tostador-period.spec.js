'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr'])test(lang+' exact pinned Tostador comparisons and reciprocal navigation work without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 const owner='/'+lang+'/archive/reference-vintage-grill-plates-and-pans.html';
 try{const p=await ctx.newPage();await p.goto(owner+'#cc-grill-tostador-period');
  const block=p.locator('#cc-grill-tostador-period');await expect(block.locator('[data-tostador-comparator]')).toHaveCount(4);await expect(block.locator('img')).toHaveCount(6);
  await expect(block.locator('a[href$="HG-1964-04.pdf#page=28"]')).toBeVisible();
  for(const slug of ['grill-plate-with-curved-ribs-and-end-channel','le-creuset-grill-plate-rectangular-black-5c15ff62ef','le-creuset-grill-plate-listed-ref-33-0026e9feb7','boxed-tabletop-grill-with-a-wire-cooking-rack-a6be75fb29']){
   await block.locator('a[href="'+slug+'.html"]').click();
   await expect(p.locator('.archive-not-for-sale')).toBeVisible();
   await expect(p.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu/'+lang+'/archive/'+slug+'.html');
   await p.locator('a[href="reference-vintage-grill-plates-and-pans.html#cc-grill-tostador-period"]').click();
   await expect(p).toHaveURL(new URL(owner+'#cc-grill-tostador-period',baseURL).href);
  }
 }finally{await ctx.close();}
});
