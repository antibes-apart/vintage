const {test, expect} = require('@playwright/test');
const profiles = require('../../archive/gallery-profile-groups.json')['vintage-grill-plates-and-pans'];
const owner = 'vintage-grill-plates-and-pans';

for (const locale of ['en', 'fr']) {
  test(`${locale}: grill storage uses the four pinned gallery views without changing canonical ownership`, async ({page}) => {
    await page.route('https://cookandcollect.eu/img/archive-specimens/**', async route => {
      await route.fulfill({response: await page.request.get(new URL(route.request().url()).pathname)});
    });
    const suffix = `/archive/reference-${owner}.html`;
    await page.goto(`/${locale}${suffix}`);
    await expect(page.locator('#cc-grill-compare')).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://cookandcollect.eu/${locale}${suffix}`);
    await expect(page.locator(`link[rel="alternate"][hreflang="${locale === 'fr' ? 'en' : 'fr'}"]`)).toHaveAttribute('href', `https://cookandcollect.eu/${locale === 'fr' ? 'en' : 'fr'}${suffix}`);
    const all = page.locator(`figure[data-archive-owner="${owner}"]`);
    await expect(all).toHaveCount(9);
    const ids = await all.evaluateAll(nodes => nodes.map(n => n.dataset.archiveGalleryOnly));
    expect(new Set(ids).size).toBe(9);
    for (const profile of profiles) {
      const group = page.locator('.archive-supporting-gallery').filter({has: page.getByRole('heading', {name: profile.title[locale], exact: true})});
      await expect(group.locator('figure')).toHaveCount(2);
      await expect(group.getByText(profile.description[locale], {exact: true})).toBeVisible();
      for (const record of profile.records) {
        const card = group.locator(`[data-archive-gallery-only="${record.specimen}"]`);
        await expect(card.locator('a')).toHaveCount(0);
        const photo = card.locator('img');
        await expect(photo).toHaveAttribute('src', `https://cookandcollect.eu${record.thumbnail.path}`);
        await photo.scrollIntoViewIfNeeded();
        await expect.poll(() => photo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
