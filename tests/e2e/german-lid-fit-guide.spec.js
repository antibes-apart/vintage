'use strict';
const {test,expect}=require('@playwright/test');
const route='/de/guides/gusseisenbraeter-ersatzdeckel-richtig-messen.html';
for(const lang of ['en','fr']){
 test(lang+' readers can open the standalone German fit and measurement workflow',async({page})=>{
  await page.goto(`/${lang}/guides/`);
  await page.locator(`[data-localized-guide-link] a[href="${route}"]`).click();
  await expect(page).toHaveURL(new RegExp(route.replace('.','\\.')+'$'));
  await expect(page.locator('html')).toHaveAttribute('lang','de');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(0);
  await expect(page.locator('#archive-examples')).toBeVisible();
  await expect(page.locator('[data-measurement-view="oval-short-axis-view"] img')).toHaveCount(1);
  await expect(page.locator('[data-measurement-view="oval-long-axis-view"] img')).toHaveCount(1);
  await expect(page.getByRole('img')).toHaveCount(6);
  await expect(page.locator('#measurement')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('a[href="/en/archive/le-creuset-vintage-oval-cocotte-in-shaded-brown-and-tan-0164f6.html"]').click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 });
}
