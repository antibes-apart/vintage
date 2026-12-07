const { test, expect } = require('@playwright/test');

test('English dating conclusion links visibly to the permanent collection', async ({ page, isMobile }) => {
  const width = isMobile ? 390 : 1440;
  await page.setViewportSize({ width, height: isMobile ? 844 : 900 });
  const guide = await page.goto('/en/guides/le-creuset-dating-guide.html');
  expect(guide.status()).toBe(200);
  const cta = page.locator('#dating-conclusion > p.guide-note + p:last-child')
    .getByRole('link', { name: 'browse the vintage Le Creuset collection', exact: true });
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute('href', '../shop/vintage-le-creuset.html');
  await cta.scrollIntoViewIfNeeded();
  await expect(cta).toBeInViewport();
  const bounds = await cta.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
  const destination = page.waitForResponse(r =>
    r.request().isNavigationRequest() &&
    new URL(r.url()).pathname === '/en/shop/vintage-le-creuset.html');
  await cta.click();
  expect((await destination).status()).toBe(200);
  await expect(page).toHaveURL(/\/en\/shop\/vintage-le-creuset\.html$/);
});
