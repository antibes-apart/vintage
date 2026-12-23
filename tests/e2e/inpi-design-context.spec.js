'use strict';
const {test,expect}=require('@playwright/test');
const {records}=require('../../scripts/pseo/inpi-design-context.cjs');
test.use({javaScriptEnabled:false});
for(const locale of ['en','fr']){
  for(const [kind,r] of [['archive',records.grill],['collection',records.fondue]]){
    test(`${locale}: historical context for ${kind} remains usable without JavaScript`,async({page,request})=>{
      const route=`/${locale}/${kind}/${r.owner}.html`;
      await page.goto(route);
      const section=page.locator('#cc-inpi-design-context');
      await expect(section).toHaveCount(1);
      await expect(section.getByRole('heading',{level:2})).toBeVisible();
      const links=section.getByRole('link');
      await expect(links).toHaveCount(2);
      await expect(links.nth(0)).toHaveAttribute('href',r.source);
      await expect(links.nth(1)).toHaveAttribute('href','../../'+r.photo);
      const response=await request.get('/'+r.photo);
      expect(response.ok()).toBeTruthy();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
      expect(overflow).toBeFalsy();
      if(kind==='archive')await expect(page.locator('.archive-not-for-sale')).toBeVisible();
      else await expect(page.locator('.item-price')).toBeVisible();
    });
  }
}
