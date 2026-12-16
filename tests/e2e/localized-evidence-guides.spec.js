'use strict';
const {test,expect}=require('@playwright/test');
const route='/nl/guides/vintage-le-creuset-braadpan-markeringen.html';
for(const lang of ['en','fr']){
 test(lang+' readers can open the standalone Dutch photographic reference',async({page})=>{
  await page.goto(`/${lang}/guides/`);
  await page.locator(`[data-localized-guide-link] a[href="${route}"]`).click();
  await expect(page).toHaveURL(new RegExp(route.replace('.','\\.')+'$'));
  await expect(page.locator('html')).toHaveAttribute('lang','nl');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(0);
  await expect(page.locator('#archive-examples')).toBeVisible();
  for(const img of await page.getByRole('img').all()){
    await expect(img).toHaveAttribute('src',/^https:\/\/images\.cookandcollect\.eu\/archive\//);
    await expect(img).toHaveAttribute('alt',/\S/);
  }
  await expect(page.getByRole('img')).toHaveCount(5);
  await expect(page.locator('#measurement')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('a[href="/en/archive/le-creuset-vintage-oval-cocotte-in-shaded-brown-and-tan-0164f6.html"]').click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 });
}
