'use strict';
const {test,expect}=require('@playwright/test');
test.use({javaScriptEnabled:false,viewport:{width:320,height:740}});
for(const code of ['en','fr'])test(code+' verified measurement group opens the exact measured reference without JavaScript',async({page})=>{
 await page.goto('/'+code+'/archive/reference-archive-cocottes.html');
 const owner=page.locator('#cc-cocotte-recorded-measurements');
 const group=owner.locator('[data-cc-measurement-group="axes"]');
 await group.locator('summary').click();
 await expect(group).toContainText(code==='fr'?'environ 19,5 cm':'about 19.5 cm');
 const example=group.locator('a[href^="cousances-oval-black-cast-iron"][href$="#cc-archive-recorded-dimensions"]');
 await example.click();
 const onRecord=page.locator('#cc-archive-recorded-dimensions');
 await expect(onRecord).toContainText(code==='fr'?'environ 19,5 cm':'about 19.5 cm');
 await onRecord.locator('a[href$="#cc-cocotte-recorded-measurements"]').click();
 await expect(owner).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});
