'use strict';
const {test,expect}=require('@playwright/test');
for(const l of ['en','fr'])test(l+' archive title search finds exact record and clears by keyboard at 320px',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.goto('/'+l+'/archive/');
 const area=page.locator('#cc-archive-finder');
 await expect(area).toBeVisible();
 const input=area.locator('input');
 await input.fill(l==='fr'?'bouilloire blanche':'white kettle');
 await expect(area.locator('a[href="/'+l+'/archive/white-kettle-with-black-upright-handle-and-separate-lid-86ded97061.html"]')).toBeVisible();
 await input.fill('zzznotacatalogueword');
 await expect(area.locator('ul li')).toHaveCount(0);
 await expect(area.getByRole('status')).toContainText(l==='fr'?'Aucun titre':'No title');
 await area.getByRole('button').focus();
 await page.keyboard.press('Enter');
 await expect(input).toHaveValue('');
 await expect(input).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});
test.describe('archive without JavaScript',()=>{
 test.use({javaScriptEnabled:false});
 test('existing archive links remain without finder',async({page})=>{
  await page.goto('/en/archive/');
  await expect(page.locator('#cc-archive-finder')).toBeHidden();
  await expect(page.locator('a[href="white-kettle-with-black-upright-handle-and-separate-lid-86ded97061.html"]').first()).toHaveCount(1);
 });
});
