const {test, expect} = require('@playwright/test');

const sold = 'rare-vintage-le-creuset-fish-baking-dish-enameled-';
const available = 'vintage-le-creuset-cast-iron-cocotte-rare-floral-d';
for (const locale of ['en', 'fr']) {
  test(`sold catalogue reference can start a separate, unsent enquiry (${locale})`, async ({page}) => {
    const route = `/${locale}/collection/${sold}.html`;
    await page.goto(route);
    await expect(page.locator('.sold-note')).toBeVisible();
    await expect(page.locator('[data-purchase-actions]')).toHaveCount(0);
    const link = page.locator('[data-similar-piece-enquiry] a');
    await expect(link).toBeVisible();
    const href = new URL(await link.getAttribute('href'));
    expect(href.origin).toBe('https://wa.me');
    expect(href.searchParams.get('text')).toContain('https://cookandcollect.eu'+route);
    await expect(page.locator('#similar-piece-note')).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-purchasable','false');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // Inspect the destination only; never send a test enquiry.
    await page.goto(`/${locale}/collection/${available}.html`);
    await expect(page.locator('[data-similar-piece-enquiry]')).toHaveCount(0);
    await expect(page.locator('[data-purchase-actions]')).toBeVisible();
    await page.goto(`/${locale}/archive/reference-archive-baking-serving-dishes.html`);
    await expect(page.locator('[data-similar-piece-enquiry]')).toHaveCount(0);
  });
}
