const {test, expect} = require('@playwright/test');
const path = require('node:path');
const tracked = require('../../scripts/images/cousances-thumbnails.json');
const {variantsFor} = require('../../scripts/images/card-thumbnails.cjs');

for (const [width, dpr, expected] of [[390, 1, 480], [390, 2, 768], [1280, 1, 480]]) {
  test(`Cousances thumbnails load at ${width}px / DPR ${dpr}, with JPEG and gallery intact`, async ({browser}, worker) => {
    test.skip(worker.project.name !== 'desktop-chromium', 'Covers explicit mobile and desktop viewport/device scales');
    const page = await browser.newPage({viewport: {width, height: 900}, deviceScaleFactor: dpr});
    try {
      await page.goto(new URL('/fr/shop/vintage-cousances.html', worker.project.use.baseURL).href);
      const cards = page.locator('[data-list="category:vintage-cousances"] .item-card');
      const covers = await cards.locator('img').evaluateAll(imgs => imgs.map(img => img.getAttribute('src')));
      const eligible = covers.map(src => src.replace(/^\.\.\/\.\.\//, '')).find(cover =>
        variantsFor(cover, path.join(__dirname, '../..'), tracked).length === 2);
      test.skip(!eligible, 'No current stock with a valid pair of pilot derivatives');
      const card = cards.filter({has: page.locator(`img[src="../../${eligible}"]`)}).first();
      const img = card.locator('img');
      await expect(card).toBeVisible();
      await img.scrollIntoViewIfNeeded();
      await expect(img).toHaveAttribute('src', /\/cover\.jpe?g$/);
      await expect(img).toHaveAttribute('alt', /\S/);
      await expect.poll(() => img.evaluate(el => el.complete && el.naturalWidth > 0 && el.currentSrc.split('/').pop())).toBe(`cover-${expected}.webp`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const itemUrl = await card.evaluate(link => link.href);
      await page.goto(itemUrl);
      await expect(page.locator('img[src*="/thumbs/cover-"]')).toHaveCount(0);
    } finally { await page.context().close(); }
  });
}
