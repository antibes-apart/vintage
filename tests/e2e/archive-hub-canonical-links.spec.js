'use strict';
const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr'])test(lang+' archive navigation keeps the old hub alias but guides users to the canonical path',async({page})=>{
 const stem='/'+lang+'/archive/';
 await page.goto(stem+'white-kettle-with-black-upright-handle-and-separate-lid-86ded97061.html');
 await page.locator('a.back-link').click();
 await expect(page).toHaveURL(new RegExp(stem+'$'));
 await page.goto(stem+'index.html');
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+stem);
 const other=lang==='fr'?'en':'fr';
 await page.locator('.lang-switch select').selectOption('../../'+other+'/archive/');
 await expect(page).toHaveURL(new RegExp('/'+other+'/archive/$'));
});
