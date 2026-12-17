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

for(const lang of ['en','fr']){
 test(lang+' readers can open the standalone Portuguese enamel photo guide',async({page})=>{
  const pt='/pt/guides/cacarola-ferro-fundido-usada-verificar-esmalte.html';
  await page.goto(`/${lang}/guides/`);
  await page.locator(`[data-localized-guide-link] a[href="${pt}"]`).click();
  await expect(page.locator('html')).toHaveAttribute('lang','pt');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://cookandcollect.eu'+pt);
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(0);
  await expect(page.getByRole('img')).toHaveCount(5);
  for(const img of await page.getByRole('img').all()) await expect(img).toHaveAttribute('alt',/\S/);
  await expect(page.getByRole('heading',{name:'O que escrever ao vendedor'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('link',{name:'Ver a ficha de arquivo (em inglês)'}).first().click();
  await expect(page.locator('.archive-not-for-sale')).toBeVisible();
 });
}

test('Dutch buyer navigates from the existing mark guide to pinned pan handle evidence',async({page})=>{
 await page.goto('/nl/guides/vintage-le-creuset-braadpan-markeringen.html');
 await page.locator('a[href="/nl/guides/vintage-koekenpan-handvat-controleren.html"]').click();
 await expect(page.getByRole('heading',{level:1})).toContainText('handvat');
 const images=page.locator('main img');
 await expect(images).toHaveCount(4);
 const joint=images.nth(1);
 await joint.scrollIntoViewIfNeeded();
 await expect.poll(()=>joint.evaluate(i=>i.complete&&i.naturalWidth>0)).toBeTruthy();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});
