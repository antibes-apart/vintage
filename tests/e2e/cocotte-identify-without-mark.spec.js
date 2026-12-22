'use strict';
const {test,expect}=require('@playwright/test');
const m=require('../../scripts/pseo/archive-release/cocotte-identify-without-mark.cjs');
for(const javaScriptEnabled of [true,false]){
 test.describe('Identification without clear maker mark (JS '+(javaScriptEnabled?'on':'off')+')',()=>{
 test.use({javaScriptEnabled});
 for(const l of ['en','fr'])test(l+' one-photo guidance and neutral checklist reciprocal link',async({page,baseURL})=>{
  const guide='/'+l+'/'+m.guide;
  await page.goto(guide);
  const section=page.locator('#'+m.anchor);await expect(section).toContainText(l==='en'?'One overall photograph':'Une vue générale');
  await section.locator('a').click();
  await expect(page).toHaveURL(new URL('/'+l+'/'+m.checklist,baseURL).href);
  await page.locator('a[href="european-enamelled-cast-iron-makers.html#'+m.anchor+'"]').click();
  await expect(page).toHaveURL(new URL(guide+'#'+m.anchor,baseURL).href);
 });
 });
}
