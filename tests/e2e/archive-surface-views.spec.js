'use strict';

const {test,expect}=require('@playwright/test');
const source=require('../../scripts/pseo/archive-release/archive-surface-views.json');
for(const lang of ['en','fr'])for(const device of ['mobile','desktop']){
 test.describe(`archive surface photos ${lang} ${device}`,()=>{
  test.use({javaScriptEnabled:false,viewport:device==='mobile'?{width:360,height:782}:{width:1280,height:850}});
  test('inspect all paired views and follow archive and existing guide paths without JS',async({page})=>{
    const loc='/'+lang;
    await page.goto(loc+'/archive/');
    await page.locator('a[href="reference-archive-cocottes.html#cc-cocotte-photo-colour-finish"]').first().click();
    const section=page.locator('#cc-cocotte-photo-colour-finish');
    await expect(section).toBeVisible();
    await expect(section.locator('figure[data-surface-view]')).toHaveCount(6);
    await expect(section.locator('figure[data-enamel-base]')).toHaveCount(1);
    await expect(section.locator('figure img[alt][width][height]')).toHaveCount(7);
    const first=source.rows[0];
    const small=section.locator(`[src="${first.outside.small.path}"]`);
    await small.scrollIntoViewIfNeeded();
    await expect(small).toBeVisible();
    await expect(section.locator(`a[href="${first.outside.full.path}"]`)).toHaveCount(1);
    const historical=section.locator('#cc-enamel-process-context');
    await historical.scrollIntoViewIfNeeded();
    await expect(historical.locator('a[href="https://patents.google.com/patent/FR2718754A1/fr"]')).toBeVisible();
    await expect(historical.locator('img')).toHaveAttribute('src',first.outside.small.path.replace('view-1-small','view-4-small'));
    await expect(historical).toContainText('nomar');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(device==='mobile'?360:1280);
    await section.locator(`a[href="${first.specimen}.html"]`).click();
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+loc+'/archive/'+first.specimen+'.html');
    await expect(page.locator('main')).toContainText(lang==='fr'?'non proposé à la vente':'Not available for purchase');
    await page.locator('a[href="reference-archive-cocottes.html#cc-enamel-process-context"]').click();
    await expect(page.locator('#cc-enamel-process-context')).toBeVisible();
    await section.locator('a[href$="#cc-surface-photo-request"]').click();
    await expect(page.locator('#cc-surface-photo-request')).toBeVisible();
    await page.goto(loc+'/guides/le-creuset-dating-guide.html');
    await page.locator('a[href$="#cc-surface-photo-request"]').click();
    await expect(page.locator('#cc-surface-photo-request')).toBeVisible();
  });
 });
}
