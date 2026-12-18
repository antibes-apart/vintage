const {test, expect} = require('@playwright/test');

for (const locale of ['en', 'fr']) {
  test(`saucepan buyer checklist and marking navigation (${locale})`, async ({page}, testInfo) => {
    await page.setViewportSize({width: testInfo.project.name === 'mobile-chromium' ? 320 : 1440, height: 900});
    await page.goto(`/${locale}/archive/cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f.html`, {waitUntil:'domcontentloaded'});
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    const card = page.locator('#cc-set-purchase-check');
    await expect(card).toBeVisible();
    await expect(card.locator('li')).toHaveCount(3);
    await card.locator('[href="#cc-archive-recorded-markings"]').click();
    await expect(page).toHaveURL(/#cc-archive-recorded-markings$/);
    await expect(page.locator('#cc-archive-recorded-markings')).toContainText('MADE IN FRANCE COUSANCES 20');
    await card.locator('[href="#mainImage"]').click();
    await expect(page).toHaveURL(/#mainImage$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
  });
}
