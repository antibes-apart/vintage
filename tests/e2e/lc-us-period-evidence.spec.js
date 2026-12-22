'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr'])test(lang+' US period evidence visible without JavaScript',async({browser,baseURL},info)=>{
 const ctx=await browser.newContext({baseURL,viewport:info.project.use.viewport,hasTouch:!!info.project.use.hasTouch,javaScriptEnabled:false});
 try{const p=await ctx.newPage();await p.goto('/'+lang+'/guides/vintage-le-creuset.html#lc-us-period');const block=p.locator('#lc-us-period');await expect(block).toBeVisible();await expect(block).toContainText('1958–1966');await expect(block).toContainText('LE CREUSET, 26');await expect(block.locator('a[href$="HG-1966-04.pdf#page=189"]')).toBeVisible();await expect(block.locator('a[href="/'+lang+'/archive/red-round-frying-pan-wooden-handle.html"]')).toBeVisible();const mama=p.locator('#lc-mari');await expect(mama).toContainText(lang==='en'?'October 1974 lecture':'conférence en octobre 1974');const source=p.locator('#lc-mari-source');await expect(source).toContainText('1975');await expect(source.locator('a[href$="Id44-5-1974.pdf#page=81"]')).toBeVisible();}finally{await ctx.close();}
});
