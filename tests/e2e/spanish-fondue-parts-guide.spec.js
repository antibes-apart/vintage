'use strict';
const {test,expect}=require('@playwright/test');
const route='/es/guides/fondue-vintage-soporte-quemador.html';
for(const lang of ['en','fr']){
 test(lang+' readers can open the standalone Spanish fondue inspection workflow',async({page})=>{
  await page.goto(`/${lang}/guides/`);
  await page.locator(`[data-localized-guide-link] a[href="${route}"]`).click();
  await expect(page).toHaveURL(new RegExp(route.replace('.','\\.')+'$'));
  await expect(page.locator('html')).toHaveAttribute('lang','es');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(0);
  await expect(page.locator('#archive-examples')).toBeVisible();
  await expect(page.locator('[data-component-view="pot-underside"] img')).toHaveAttribute('alt',/boca abajo/);
  await expect(page.locator('[data-component-view="empty-support"] img')).toHaveCount(1);
  const localPhotos=page.locator('img[src^="/img/archive-specimens/"]');
  await expect(localPhotos).toHaveCount(2);
  for(const image of await localPhotos.all()){
   await image.scrollIntoViewIfNeeded();
   await expect.poll(()=>image.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.getByRole('img')).toHaveCount(5);
  await expect(page.locator('#measurement')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('a[href="/en/archive/nomar-cast-iron-fondue-set-with-floral-motif-c719f0.html"]').click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 });
}
