'use strict';

const {test,expect}=require('@playwright/test');
const source=require('../../scripts/pseo/archive-release/set-inclusion-evidence.json');
for(const lang of ['en','fr'])for(const device of ['mobile','desktop']){
 test.describe(`set inclusion ${lang} ${device}`,()=>{
  const width=device==='mobile'?360:1280;
  test.use({javaScriptEnabled:false,viewport:{width,height:820}});
  test('compare paired archival evidence and return to existing buyer and reference owners',async({page})=>{
    const loc='/'+lang, archive=loc+'/archive/';
    await page.goto(archive+'#cc-set-inclusion');
    const checklist=page.locator('#cc-set-inclusion');
    await expect(checklist).toBeVisible();
    await expect(checklist.locator('ol > li')).toHaveCount(3);
    await expect(page.locator('#cc-set-include-coffee-tea figure')).toHaveCount(2);
    await checklist.locator('a[href$="#cc-set-include-fondue"]').click();
    const fundue=page.locator('#cc-set-include-fondue');
    await expect(fundue).toBeVisible();
    const expected=source.shelves.find(s=>s.id==='fondue').cards.flatMap(c=>c.observations);
    expect(expected).toHaveLength(11);
    await expect(fundue.locator('figure')).toHaveCount(expected.length);
    await expect(fundue.locator('figure img[alt][width][height]')).toHaveCount(expected.length);
    const first=source.shelves.find(s=>s.id==='fondue').cards[0];
    await fundue.locator(`[href="${first.specimen}.html"]`).click();
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+archive+first.specimen+'.html');
    await expect(page.locator('main')).toContainText(lang==='fr'?'non proposé à la vente':'Not available for purchase');
    await page.locator('a[href$="#cc-set-include-fondue"]').click();
    await fundue.locator('a[href$="#cc-set-inclusion"]').click();
    await checklist.locator('a[href$="#cc-set-include-accessories"]').click();
    const accessories=page.locator('#cc-set-include-accessories');
    await expect(accessories).toBeVisible();
    await expect(accessories.locator('figure')).toHaveCount(4);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await accessories.locator('a[href$="#cc-set-inclusion"]').click();
    await checklist.locator('a[href*="/guides/"]').click();
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(page).toHaveURL(new RegExp(loc+'/guides/'));
  });
 });
}
