const {test,expect} = require('@playwright/test');

for (const locale of ['fr','en']) {
  test(`${locale}: old archive bookmarks still lead to the full cocotte comparison`,async ({page})=>{
    await page.goto(`/${locale}/archive/#cc-cocotte-lid-compare`);
    const bridge=page.locator('a#cc-cocotte-lid-compare');
    await expect(bridge).toBeVisible();
    await bridge.click();
    await expect(page).toHaveURL(/\/reference-archive-cocottes\.html#cc-cocotte-lid-compare$/);
    await expect(page.locator('.cc-compare#cc-cocotte-lid-compare')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  });

  test(`${locale}: remaining galleries expand without JavaScript`,async ({browser,baseURL})=>{
    const context=await browser.newContext({javaScriptEnabled:false,baseURL});
    try{
      const page=await context.newPage();
      await page.goto(`/${locale}/archive/`);
      const details=page.locator('#browse-archive-frying-pans');
      await expect(details.locator('.cc-compare')).toBeHidden();
      await details.locator('summary').press('Enter');
      await expect(details.locator('.cc-compare')).toBeVisible();
      await page.locator('#archive-baking-serving-dishes h3 a').click();
      await expect(page).toHaveURL(/\/reference-archive-baking-serving-dishes\.html$/);
      await expect(page.locator('#cc-baking-compare')).toBeVisible();
    } finally {await context.close();}
  });
}
