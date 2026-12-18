const {test, expect} = require('@playwright/test');
const route='/it/guides/punzoni-pentole-rame-francese.html';
for(const lang of ['en','fr']){
 test(`${lang} guide index discovers the Italian copper mark walkthrough`,async({page})=>{
  await page.goto(`/${lang}/guides/index.html`);
  await page.locator(`[data-localized-guide-link] a[href="${route}"]`).click();
  await expect(page).toHaveURL(new RegExp(route));
  await expect(page.locator('html')).toHaveAttribute('lang','it');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
  await expect(page.locator('link[rel=alternate]')).toHaveCount(2);
  const pictures=page.locator('figure[data-copper-mark] img');
  await expect(pictures).toHaveCount(3);
  for(const img of await pictures.all()){
   await img.scrollIntoViewIfNeeded();
   await expect.poll(()=>img.evaluate(x=>x.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.locator('a[href="/it/guides/casseruola-rame-vintage-stagnata-o-non-stagnata.html"]')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 });
}

test('Spanish and Italian copper mark pages are reciprocal and all reviewed photos load',async({page},info)=>{
 const es='/es/guides/sellos-utensilios-cobre-frances-antiguo.html';
 await page.setViewportSize({width:info.project.name==='mobile-chromium'?320:1440,height:840});
 for(const [url,locale] of [[es,'es'],[route,'it']]){
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  await expect(page.locator('head link[rel="alternate"][hreflang="es"]')).toHaveAttribute('href','https://cookandcollect.eu'+es);
  await expect(page.locator('head link[rel="alternate"][hreflang="it"]')).toHaveAttribute('href','https://cookandcollect.eu'+route);
  const pictures=page.locator('figure[data-copper-mark] img');
  await expect(pictures).toHaveCount(3);
  for(const img of await pictures.all()){
   await img.scrollIntoViewIfNeeded();
   await expect.poll(()=>img.evaluate(x=>x.complete&&x.naturalWidth>0)).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width+1);
 }
});
