'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr'])test(lang+' verified historical retail comparisons visible without JS',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 try{const p=await ctx.newPage();await p.goto('/'+lang+'/guides/vintage-le-creuset.html#cc-lc-1955-retail');const retail=p.locator('#cc-lc-1955-retail');await expect(retail).toBeVisible();await expect(retail).toContainText('Wiggs');await expect(retail.locator('a[href*="our.oakland.edu"]')).toBeVisible();await expect(retail.locator('a[href$="le-creuset-frying-pan-listed-ref-20-18d9c5f1a9.html"]')).toBeVisible();
 const c=p.locator('[data-cc-model="coquelle"]');await expect(c.locator('#cc-coquelle-1963-retail')).toBeVisible();await expect(c).toContainText('Village Wine Shop');await expect(c.locator('a[href$="1963-03-14.pdf#page=17"]')).toBeVisible();const sold=c.locator('a[href$="rare-vintage-le-creuset-raymond-loewy-coquelle-n45.html"]');await expect(sold).toBeVisible();await sold.click();await expect(p).toHaveURL(new RegExp('/'+lang+'/collection/rare-vintage-le-creuset-raymond-loewy-coquelle-n45.html'));}finally{await ctx.close();}
});
