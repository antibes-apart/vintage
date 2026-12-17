'use strict';
const {test,expect}=require('@playwright/test');
test.use({javaScriptEnabled:false,viewport:{width:320,height:740}});
for(const code of ['en','fr'])test(code+' archive literal mark and location stay available without JavaScript',async({page})=>{
 await page.goto('/'+code+'/archive/');
 const owner=page.locator('#cc-archive-mark-register');
 await owner.locator('[data-cc-mark-group="symbols"] summary').click();
 const example=owner.locator('a[href^="nomar-paul-bocuse-oval-automijoteur"][href$="#cc-archive-recorded-markings"]');
 await expect(example).toBeVisible();
 await expect(example.locator('..')).toContainText(code==='fr'?'Couvercle':'Lid');
 await example.click();
 const onRecord=page.locator('#cc-archive-recorded-markings');
 await expect(onRecord).toContainText('31');
 await onRecord.locator('a[href="index.html#cc-archive-mark-register"]').click();
 await expect(owner).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});
