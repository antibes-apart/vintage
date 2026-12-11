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
    const record = require(path.join(__dirname, '../..', 'archive', slug, 'info.json'));
    const photoCount = record.photos.length;
    expect(photoCount).toBeGreaterThan(0);
    const thumbs = page.locator('.thumbnails img');
    await expect(thumbs).toHaveCount(photoCount === 1 ? 0 : photoCount);
    const imageURL = index => 'https://cookandcollect.eu/' + record.photos[index].key;
    await expect(main).toHaveAttribute('src', imageURL(0));
    if (photoCount > 1) {
      await thumbs.nth(1).click();
      await expect(main).toHaveAttribute('src', imageURL(1));
    } else {
      await main.click();
      await expect(page.locator('#lightbox')).toHaveClass(/\bopen\b/);
      await expect(page.locator('#lightboxImg')).toHaveAttribute('src', imageURL(0));
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  });
}
