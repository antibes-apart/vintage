'use strict';
const {test, expect} = require('@playwright/test');

for (const locale of ['en','fr']) {
  test(`${locale}: native photo lookup surfaces ambiguity using actual archive evidence`, async ({page}) => {
    await page.goto(`/${locale}/archive/reference-archive-cocottes.html`);
    await page.locator('a[href="#cc-cocotte-photo-lookup"]').click();
    await expect(page).toHaveURL(/#cc-cocotte-photo-lookup$/);
    const panel = page.locator('#cc-cocotte-photo-lookup');
    const lid = panel.locator('[data-cc-photo-view="lid"]');
    await lid.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(lid).toHaveAttribute('open','');
    const ambiguous = lid.locator('[data-cc-evidence-state="ambiguous"]');
    await expect(ambiguous).toBeVisible();
    await expect(ambiguous.locator('figure')).toHaveCount(2);
    const photo=ambiguous.locator('img').first();
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate(img => img.complete && img.naturalWidth > 0)).toBeTruthy();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    const related = ambiguous.locator('a').first();
    await related.click();
    await expect(page).toHaveURL(new RegExp('/'+locale+'/archive/blue-handled-cocotte-with-recessed-lid-5711f2a13d\\.html$'));
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  });
}
