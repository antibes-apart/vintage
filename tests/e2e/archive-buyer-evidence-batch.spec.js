'use strict';
const {test,expect}=require('@playwright/test');
for(const l of ['en','fr']){
 test(l+' baking-dish marks retain their exact archive and do not imply dimensions',async({page})=>{
  const anchor='cc-baking-mark-32';
  await page.goto('/'+l+'/archive/reference-archive-baking-serving-dishes.html#'+anchor);
  const box=page.locator('#'+anchor);
  await expect(box.getByRole('heading')).toBeVisible();
  await expect(box.locator('img')).toHaveCount(3);
  await expect(box).toContainText('32 cm');
  await expect(page.locator('#cc-terrine-lid-rim-compare')).toHaveCount(1);
  await box.getByRole('link').last().click();
  await expect(page).toHaveURL(/baking-dish-listed-ref-32-91956b9a2f\.html$/);
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  await page.locator('a[href$="#'+anchor+'"]').click();
  await expect(box).toBeVisible();
 });
 test(l+' existing terrine route separates references and opens the archived record',async({page})=>{
  await page.goto('/'+l+'/archive/reference-archive-baking-serving-dishes.html#cc-terrine-evidence-index');
  const box=page.locator('#cc-terrine-evidence-index');
  await expect(box.locator('a[href$=".html"]')).toHaveCount(5);
  await box.locator('a[href$=".html"]').first().click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  await page.locator('a[href$="#cc-terrine-evidence-index"]').click();
  await expect(box).toBeVisible();
 });
 test(l+' warmer support and replacement knob check keep links and do not replace existing guides',async({page})=>{
  await page.goto('/'+l+'/archive/reference-vintage-table-food-warmers.html#cc-warmer-supported-area');
  await expect(page.locator('#cc-warmer-base-compare')).toHaveCount(1);
  await expect(page.locator('#cc-warmer-supported-area a')).toHaveCount(2);
  await page.goto('/'+l+'/guides/vintage-cocotte-photo-checklist.html#cc-cocotte-knob-check');
  const box=page.locator('#cc-cocotte-knob-check');
  await expect(box.getByRole('heading')).toBeVisible();
  await expect(box.locator('img[src^="https://images.cookandcollect.eu/archive/"]')).toHaveCount(2);
  await box.locator('a').first().click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 });
}
