const {test, expect} = require('@playwright/test');

test('Portuguese comparison is discoverable and six original buyer evidence views load', async ({page},info) => {
  await page.setViewportSize({width:info.project.name==='mobile-chromium'?320:1440,height:900});
  await page.goto('/en/guides/');
  const route='/pt/guides/baldes-champanhe-vintage-marcas.html';
  const link=page.locator('a[href="'+route+'"]');
  await expect(link).toHaveAttribute('lang','pt');
  await link.click();
  await expect(page).toHaveURL(new RegExp(route.replaceAll('.','\\.')+'$'));
  await expect(page.locator('html')).toHaveAttribute('lang','pt');
  await expect(page.locator('h1')).toContainText('como ler a marca da base');
  const pictures=page.locator('.guide-figure-pair img');
  await expect(pictures).toHaveCount(6);
  for(const img of await pictures.all()){
    await img.scrollIntoViewIfNeeded();
    await expect.poll(()=>img.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
  }
  await expect(page.locator('.guide-references a[href$="taittinger-champagne-bucket-guy-degrenne-stainless.html"]')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width+1);
});
