const {test, expect} = require('@playwright/test');
const policy = require('../../archive/public-photo-release.json');
const path = require('node:path');
for (const slug of Object.keys(policy.objects)) for (const locale of ['en','fr']) {
  test(`reviewed archive specimen ${locale} ${slug}`,async ({page})=>{
    await page.route('https://cookandcollect.eu/img/archive-specimens/**/*.webp', route=>{
      const asset = new URL(route.request().url()).pathname;
      return route.fulfill({path:path.join(__dirname,'../..',asset.slice(1)),contentType:'image/webp'});
    });
    const target=`/${locale}/archive/${slug}.html`;
    const res=await page.goto(target);
    expect(res.status()).toBe(200);
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://cookandcollect.eu'+target);
    await expect(page.locator('link[hreflang='+(locale==='en'?'fr':'en')+']')).toHaveAttribute('href',`https://cookandcollect.eu/${locale==='en'?'fr':'en'}/archive/${slug}.html`);
    const main=page.locator('#mainImage');
    await expect.poll(()=>main.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    await page.locator('.thumbnails img').nth(1).click();
    await expect(main).toHaveAttribute('src',/view-2\.webp$/);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  });
}
