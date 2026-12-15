const { test, expect } = require('@playwright/test');

for (const lang of ['fr','en']) {
  test(`${lang}: collector reaches model evidence from dating guide`, async ({page}) => {
    await page.goto(`/${lang}/guides/le-creuset-dating-guide.html`);
    await page.locator('a[href="vintage-le-creuset.html#cc-le-creuset-model-field-guide"]').click();
    await expect(page).toHaveURL(/#cc-le-creuset-model-field-guide$/);
    const panel = page.locator('#cc-le-creuset-model-field-guide');
    await expect(panel.getByRole('heading', {level: 2})).toBeVisible();
    await expect(panel.getByRole('heading', {level: 3})).toHaveCount(4);
    await expect(panel.getByRole('heading', {name:'La Mama'})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await panel.locator('a[href="#cc-la-mama-photo"]').click();
    await expect(page).toHaveURL(/#cc-la-mama-photo$/);
    const image = page.locator('#cc-la-mama-photo');
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBeTruthy();
  });
}
