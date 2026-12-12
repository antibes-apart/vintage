const {test, expect} = require('@playwright/test');
const policy = require('../../archive/public-photo-release.json');
const path = require('node:path');
for (const [slug, pin] of Object.entries(policy.objects)) for (const locale of ['en','fr']) {
  if (pin.gallery_owner) continue;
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

const graph = require('../../archive/relationship-graph.json');
const {ownerRoute} = require('../../scripts/pseo/archive-release/archive-graph.cjs');
const byPage = new Map();
for (const [slug, ownerId] of Object.entries(graph.galleryOnly || {})) {
  const pageName = ownerRoute(graph.owners, ownerId);
  if (!byPage.has(pageName)) byPage.set(pageName, new Map());
  const byOwner = byPage.get(pageName);
  if (!byOwner.has(ownerId)) byOwner.set(ownerId, []);
  byOwner.get(ownerId).push(slug);
}
for (const [pageName, byOwner] of byPage) for (const locale of ['en','fr']) {
  test(`gallery-only archive content on the canonical owner: ${locale} ${pageName}`, async ({page,request}) => {
    await page.route('https://cookandcollect.eu/img/archive-specimens/**/*.webp', route => {
      const file = new URL(route.request().url()).pathname;
      return route.fulfill({path:path.join(__dirname,'../..',file.slice(1)),contentType:'image/webp'});
    });
    const target = `/${locale}/archive/${pageName}`;
    const res = await page.goto(target);
    expect(res.status()).toBe(200);
    for (const [ownerId, slugs] of byOwner) {
      const selector = page.locator(`[data-archive-gallery-only][data-archive-owner="${ownerId}"]`);
      await expect(selector).toHaveCount(slugs.length);
      expect((await selector.evaluateAll(cards => cards.map(c => c.getAttribute('data-archive-gallery-only')))).sort()).toEqual([...slugs].sort());
      const details = page.locator(`#browse-${ownerId}`);
      if (await details.count()) await details.locator('summary').click();
      const example = selector.first();
      await expect(example.locator('a')).toHaveCount(0);
      const thumb = example.locator('img');
      await thumb.scrollIntoViewIfNeeded();
      await expect(thumb).toBeVisible();
      await expect.poll(() => thumb.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
      expect((await request.get(`/${locale}/archive/${slugs[0]}.html`)).status()).toBe(404);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  });
}
