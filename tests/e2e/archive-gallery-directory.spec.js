'use strict';
const {test,expect}=require('@playwright/test');
test.use({javaScriptEnabled:false,viewport:{width:320,height:740}});
for(const code of ['en','fr'])test(code+' photo-only directory reveals targets in inline and standalone archive galleries',async({page})=>{
 const index='/'+code+'/archive/';
 for(const group of ['archive-fondue-sets','vintage-grill-plates-and-pans']){
  await page.goto(index);
  const directory=page.locator('#cc-archive-gallery-directory');
  await directory.locator(':scope > details > summary').click();
  const exact=directory.locator('[data-cc-gallery-index="'+group+'"]');
  await exact.locator('summary').click();
  const example=exact.locator('a').first();
  const href=await example.getAttribute('href');
  const fragment=href.split('#')[1];
  await example.click();
  const target=page.locator('#'+fragment);
  await expect(target).toBeVisible();
  await expect(target.locator('.archive-gallery-status')).toBeVisible();
  await expect(page).toHaveURL(new RegExp('#'+fragment+'$'));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 }
});
