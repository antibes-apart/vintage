'use strict';

const {test,expect}=require('@playwright/test');
const profiles=require('../../scripts/pseo/archive-release/archive-anatomy-profiles.json');
const candidates=profiles['archive-frying-pans'].profiles[0].specimens;
for(const lang of ['en','fr'])for(const device of ['mobile','desktop']){
 test.describe(`pan floor evidence ${lang} ${device}`,()=>{
  const width=device==='mobile'?360:1280;
  test.use({javaScriptEnabled:false,viewport:{width,height:820}});
  test('compare the two photos and return through exact canonical without JavaScript',async({page})=>{
    const loc='/'+lang, archive=loc+'/archive/', owner='reference-archive-frying-pans.html';
    await page.goto(archive+owner);
    const section=page.locator('#cc-photo-pan-floor-and-wall');
    await page.locator('a[href="#cc-photo-pan-floor-and-wall"]').click();
    await expect(section).toBeVisible();
    await expect(section.locator('article')).toHaveCount(2);
    await expect(section.locator('figure img[alt][width][height]')).toHaveCount(2);
    for(const c of candidates){
     const key=c.specimen;
     await section.locator(`[href="${key}.html"]`).click();
     await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+archive+key+'.html');
     await expect(page.locator('main')).toContainText(lang==='fr'?'non proposé à la vente':'Not available for purchase');
     await page.locator('a[href*="#cc-photo-pan-floor-and-wall-"]').click();
     await expect(section).toBeVisible();
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
 });
}
