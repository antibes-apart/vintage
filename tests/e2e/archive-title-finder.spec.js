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

for(const l of ['en','fr'])test(l+' archive facets and show-more reach existing reference pages without a new URL',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 const landing='/'+l+'/archive/';
 await page.goto(landing);
 const area=page.locator('#cc-archive-finder'),type=area.locator('#cc-archive-type'),
  group=area.locator('#cc-archive-group'),list=area.locator('ul li'),more=area.locator('#cc-archive-more');
 await expect(type).toBeVisible();
 await type.selectOption('cocottes');
 await expect(list).toHaveCount(8);
 await expect(more).toBeVisible();
 await more.focus();
 await page.keyboard.press('Enter');
 await expect(list.nth(8).locator('a')).toBeFocused();
 expect(await list.count()).toBeGreaterThan(8);
 for(const link of await area.locator('ul a').evaluateAll(as=>as.map(a=>a.getAttribute('href')))){
  expect(link.startsWith(landing)).toBe(true);
  expect(link.endsWith('.html')).toBe(true);
 }
 await group.selectOption('le-creuset');
 await expect(list.first()).toBeVisible();
 await expect(page).toHaveURL(new RegExp(landing+'$'));
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 const destination=await list.first().locator('a').getAttribute('href');
 await list.first().locator('a').click();
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+destination);
 await page.goBack();
 await area.locator('#cc-archive-clear').click();
 await expect(type).toHaveValue('');
 await expect(group).toHaveValue('');
 await expect(area.locator('input')).toBeFocused();
});
