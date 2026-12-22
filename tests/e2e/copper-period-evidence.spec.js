'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr']){
 test(lang+' copper source comparisons are crawlable without JavaScript and keep canonical owners',async({browser,baseURL},info)=>{
  const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
  try{
   const p=await ctx.newPage();
   for(const [slug,anchor,source,phrase] of [
    ['e-dehillerin-copper-cookware','cc-dehillerin-1984','dehillerin-1984-price-list.pdf#page=2','CUPRONIL'],
    ['mauviel-vintage-copper-cookware','cc-mauviel-2013','Mauviel-2013-catalog.pdf#page=21','M’heritage']
   ]){
    const route='/'+lang+'/guides/'+slug+'.html';
    await p.goto(route+'#'+anchor);
    await expect(p.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
    await expect(p.locator('#'+anchor)).toBeVisible();
    const block=p.locator('section[aria-labelledby="'+anchor+'"]');
    await expect(block).toContainText(phrase);
    await expect(block.locator('a[href$="'+source+'"]')).toBeVisible();
    await expect(block.locator('a[href$="'+source+'"]')).toHaveAttribute('rel','noopener noreferrer');
   }
  }finally{await ctx.close();}
 });
}
