const {test,expect}=require('@playwright/test');
for(const lang of ['en','fr']) test(lang+' copper guide shows the two kettle photos and opens the archived control',async({page})=>{
  const response=await page.goto('/'+lang+'/guides/vintage-french-copper-cookware.html#cc-kettle-lid-evidence');
  expect(response.status()).toBe(200);
  const section=page.locator('#cc-kettle-lid-evidence');
  await expect(section.getByRole('heading')).toBeVisible();
  const images=section.locator('img');
  await expect(images).toHaveCount(2);
  for(const image of await images.all()){
    await image.scrollIntoViewIfNeeded();
    await expect.poll(()=>image.evaluate(img=>img.complete&&img.naturalWidth>0)).toBeTruthy();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  await section.locator('a[href*="white-kettle-with-black-upright-handle"]').click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
});
