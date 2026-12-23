'use strict';
const {test,expect}=require('@playwright/test');
const {rows,anchor}=require('../../scripts/pseo/copper-stamp-comparison.cjs');
for(const lang of ['en','fr'])for(const js of [true,false]){
 test(`copper stamp evidence ${lang} ${js?'JS':'no JS'}`,async({browser,baseURL},info)=>{
   const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:js});
   try{
    const p=await ctx.newPage();
    const prefix='/'+lang,guide=prefix+'/guides/vintage-french-copper-cookware.html';
    const section=p.locator('#'+anchor);
    for(const row of rows){
      await p.goto(guide+'#'+anchor);
      await expect(p.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+guide);
      await expect(section).toBeVisible();
      await expect(section).toContainText('CUIVRELAC');
      await expect(section).toContainText('DE CUISINE');
      await expect(section.locator('article')).toHaveCount(2);
      const asset='/img/archive-specimens/'+row.slug+'/view-'+row.view;
      const image=section.locator('img[src="'+asset+'-small.webp"]');
      await image.scrollIntoViewIfNeeded();
      await expect(image).toBeVisible();
      await expect.poll(()=>image.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
      await expect(section.locator('a[href="'+asset+'.webp"]')).toHaveCount(1);
      expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await p.evaluate(()=>window.innerWidth));
      await section.locator('a[href="../archive/'+row.slug+'.html"]').click();
      await expect(p.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+prefix+'/archive/'+row.slug+'.html');
      await expect(p.locator('.archive-not-for-sale')).toBeVisible();
      await p.locator('a[href="../guides/vintage-french-copper-cookware.html#'+anchor+'"]').click();
      await expect(section).toBeVisible();
    }
   }finally{await ctx.close();}
 });
}
