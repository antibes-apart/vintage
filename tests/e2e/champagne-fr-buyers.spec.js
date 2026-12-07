const { test, expect } = require('@playwright/test');

test('French champagne guide offers two real examples and keeps the existing destination', async ({page}) => {
  await page.goto('/fr/guides/vintage-french-champagne-buckets.html');
  const section = page.locator('section[aria-labelledby="guide-seau-choisir"]');
  await expect(section.getByRole('heading', {name:'Quel seau à champagne vintage choisir ?'})).toBeVisible();
  await expect(section.getByText('pas une liste de stock', {exact:false})).toBeVisible();
  await expect(section.getByRole('link')).toHaveCount(3);
  const links = [
    [/Veuve Clicquot/, 'veuve-clicquot-ponsardin-champagne-bucket-orange-fr.html'],
    [/Taittinger/, 'taittinger-champagne-bucket-guy-degrenne-stainless.html'],
  ];
  for (const [label, slug] of links) {
    await section.getByRole('link', {name:label}).click();
    expect(new URL(page.url()).pathname).toBe('/fr/collection/' + slug);
    await expect(page.getByRole('heading', {level:1})).toBeVisible();
    await page.goBack();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await section.getByRole('link', {name:/livraison/}).click();
  expect(new URL(page.url()).pathname).toBe('/fr/shipping.html');
  await page.goto('/en/guides/vintage-french-champagne-buckets.html');
  await expect(page.locator('#guide-seau-choisir')).toHaveCount(0);
});
