'use strict';
const {test,expect}=require('@playwright/test');
const engine=require('../../scripts/pseo/localized-evidence-guides.cjs');
test.use({javaScriptEnabled:false});
for(const row of engine.registered().filter(x=>x.workflow==='enamel-photo-inspection')){
 test(row.locale+' opens enamel inspection without JavaScript',async({page},info)=>{
  if(info.project.name==='mobile-chromium') await page.setViewportSize({width:320,height:800});
  expect((await page.goto(row.route)).ok()).toBe(true);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('main article img')).toHaveCount(5);
  await expect(page.locator('head link[rel="alternate"]')).toHaveCount(5);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
 });
}
