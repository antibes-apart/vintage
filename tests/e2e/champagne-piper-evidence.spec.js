const {test, expect} = require('@playwright/test');

const slug = 'piper-lettered-champagne-coolers-in-red-and-silver-toned-finis-f71be4a784';

for (const locale of ['en', 'fr']) {
  test(`the ${locale} Champagne owner links to one scoped Piper archive record`, async ({page}) => {
    await page.route('https://cookandcollect.eu/img/archive-specimens/**', async route => {
      const asset = new URL(route.request().url()).pathname;
      await route.fulfill({response: await page.request.get(asset)});
    });
    await page.goto(`/${locale}/guides/vintage-french-champagne-buckets.html`);
    await page.locator('a[href="../archive/#archive-champagne-buckets"]').click();
    const family = page.locator('#archive-champagne-buckets');
    const gallery = family.locator('details');
    await gallery.locator('summary').click();
    await expect(gallery.locator('#cc-pommery-bucket-basin')).toBeVisible();
    const card = gallery.locator(`a.item-card[href="${slug}.html"]`);
    await expect(card).toHaveCount(1);
    await card.click();
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await expect(page.getByText(/PIPER-HEIDSIECK.*CHAMPAGNE/)).toBeVisible();
    const photo = page.locator(`img[src*="/${slug}/"]`).first();
    await expect.poll(() => photo.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
}
