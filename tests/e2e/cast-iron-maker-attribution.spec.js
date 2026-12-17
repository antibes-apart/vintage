'use strict';
const {test, expect} = require('@playwright/test');

for (const locale of ['en','fr']) {
  test(`${locale}: maker guide distinguishes the evidence and opens the archive record`, async ({page}) => {
    await page.goto(`/${locale}/guides/european-enamelled-cast-iron-makers.html`);
    await page.locator('a[href="#cc-maker-attribution"]').click();
    await expect(page).toHaveURL(/#cc-maker-attribution$/);
    const block=page.locator('#cc-maker-attribution');
    await expect(block.locator('[data-cc-maker-proof="body-mark"]')).toContainText('COUSANCES FRANCE');
    const number=block.locator('[data-cc-maker-proof="number-only"]');
    await expect(number).toContainText('31');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await number.getByRole('link').click();
    await expect(page).toHaveURL(/\/archive\/nomar-paul-bocuse-oval-automijoteur-cocotte-in-matte-black-157cad\.html$/);
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await expect(page.locator('h1')).toContainText('31');
    await expect(page.locator('h1')).not.toContainText('Paul Bocuse');
    await expect(page.locator('.archive-findings')).toContainText(locale==='en'?'unconfirmed':'non confirmés');
    await expect(page.locator('.archive-available')).toHaveCount(0);
  });
}
