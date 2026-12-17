'use strict';
const {test,expect}=require('@playwright/test');
for(const l of ['en','fr'])test(l+' two former reference-29 duplicate titles are distinguishable without changing canonical IDs',async({page})=>{
 for(const [suffix,word] of [['3b435fd82c',l==='en'?'brown':'brune'],['86218b8f25',l==='en'?'pink':'rose']]){
  const p='/'+l+'/archive/le-creuset-cocotte-listed-ref-29-'+suffix+'.html';
  await page.goto(p);
  await expect(page.locator('h1')).toContainText(word);
  await expect(page).toHaveTitle(new RegExp(word));
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+p);
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 }
});
