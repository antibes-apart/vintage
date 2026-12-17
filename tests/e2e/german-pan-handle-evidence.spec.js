'use strict';
const {test,expect}=require('@playwright/test');
const slug='/de/guides/alte-bratpfanne-griff-pruefen.html';
for(const lang of ['en','fr'])test(lang+' guide index discovers German pan-handle evidence and a non-sale archival example',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.goto('/'+lang+'/guides/index.html');
 await page.locator('a[href="'+slug+'"][lang="de"]').click();
 await expect(page.locator('html')).toHaveAttribute('lang','de');
 await expect(page.locator('main img')).toHaveCount(4);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 const archive=page.locator('main a[href="/en/archive/red-round-frying-pan-wooden-handle.html"]');
 await archive.click();
 await expect(page.locator('.archive-not-for-sale')).toBeVisible();
});
