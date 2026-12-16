'use strict';
const {test, expect}=require('@playwright/test');
const config=require('../../scripts/pseo/archive-release/champagne-handle-views.json');

for(const [locale,owner] of Object.entries(config.owners)){
 test(locale+' readers can compare photo pairs and reach their non-sale archive source',async({page})=>{
  await page.goto(owner.route);
  const panel=page.locator('#'+config.id);
  await expect(panel.getByRole('heading',{level:2})).toBeVisible();
  await expect(panel.locator('article')).toHaveCount(2);
  for(const [i,row] of config.cases.entries()){
   const card=panel.locator('article').nth(i);
   for(const view of row.views){
    const img=card.locator(`[data-paired-view="${view.role}"] img`);
    await expect(img).toHaveAttribute('src',view.asset.path);
    await img.scrollIntoViewIfNeeded();
    await expect.poll(()=>img.evaluate(x=>x.naturalWidth)).toBeGreaterThan(0);
   }
   await expect(card.getByRole('link')).toHaveAttribute('href',`/en/archive/${row.specimen}.html`);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await panel.getByRole('link').first().click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 });
}
