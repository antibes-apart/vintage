'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr'])test(lang+' historical brand/material context visible without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 try{const p=await ctx.newPage();await p.goto('/'+lang+'/guides/european-enamelled-cast-iron-makers.html#cc-cousances-brand-context');const block=p.locator('#cc-cousances-brand-context');await expect(block).toBeVisible();await expect(block).toContainText('A.C., André, Doufeu');await expect(block).toContainText('1969');await expect(block).toContainText('LA DOUFEU COUSANCES');await expect(block.locator('a[href$="2419.pdf#page=13"]')).toBeVisible();await expect(block.locator('a[href$="reference-archive-cocottes.html#cc-cocotte-lid-compare"]')).toBeVisible();await expect(block.locator('a[href$="cousances-labelled-tall-orange-pot-with-box-reference-3191.html"]')).toBeVisible();}finally{await ctx.close();}
});
