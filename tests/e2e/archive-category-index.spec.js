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

  test(`${locale}: frying-pan archive opens from the previous gallery and comparison anchors`,async ({page})=>{
    await page.route('https://cookandcollect.eu/img/archive-specimens/**', async route => {
      const asset = new URL(route.request().url()).pathname;
      await route.fulfill({response: await page.request.get(asset)});
    });
    const hub=`/${locale}/archive/`;
    await page.goto(hub+'#browse-archive-frying-pans');
    await page.locator('#browse-archive-frying-pans').click();
    await expect(page).toHaveURL(/reference-archive-frying-pans\.html$/);
    const profiles=page.locator('.archive-supporting-gallery').first();
    await expect(profiles.locator('figure[data-archive-gallery-only]')).toHaveCount(2);
    for(const photo of await profiles.locator('img').all()){
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(()=>photo.evaluate(image=>image.naturalWidth)).toBeGreaterThan(0);
    }
    await expect(page.locator('#cc-frying-pan-base-compare')).toBeVisible();
    await expect(page.locator('.archive-available')).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.goto(hub+'#cc-frying-pan-base-compare');
    await page.locator('a#cc-frying-pan-base-compare').click();
    await expect(page).toHaveURL(/reference-archive-frying-pans\.html#cc-frying-pan-base-compare$/);
  });

  test(`${locale}: remaining galleries expand without JavaScript`,async ({browser,baseURL})=>{
    const context=await browser.newContext({javaScriptEnabled:false,baseURL});
    try{
      const page=await context.newPage();
      await page.goto(`/${locale}/archive/`);
      const details=page.locator('#browse-archive-saucepans');
      await expect(details.locator('#cc-saucepan-marks-compare')).toBeHidden();
      await details.locator('summary').press('Enter');
      await expect(details.locator('#cc-saucepan-marks-compare')).toBeVisible();
      await page.locator('#archive-baking-serving-dishes h3 a').click();
      await expect(page).toHaveURL(/\/reference-archive-baking-serving-dishes\.html$/);
      await expect(page.locator('#cc-baking-compare')).toBeVisible();
    } finally {await context.close();}
  });
}
