const { test, expect } = require('@playwright/test');

test('French Le Creuset buying advice stays readable and links to the catalogue and shipping', async ({page}) => {
  await page.goto('/fr/shop/vintage-le-creuset.html');
  await expect(page.getByRole('heading', {name:'Fonte Le Creuset vintage et d’occasion'})).toBeVisible();
  const advice = page.getByRole('heading', {name:'Bien choisir une pièce Le Creuset d’occasion'}).locator('..');
  await expect(advice).toBeVisible();
  expect(await advice.evaluate(e => e.scrollWidth <= e.clientWidth)).toBeTruthy();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBeTruthy();
  const stockLink = advice.getByRole('link',{name:'Voir les pièces disponibles'});
  await stockLink.click();
  await expect(page).toHaveURL(/#pieces-disponibles$/);
  await expect(page.locator('#pieces-disponibles')).toBeVisible();
  await expect(page.locator('.items-grid .item-card').first()).toBeVisible();
  await advice.getByRole('link',{name:'Consulter les informations de livraison'}).click();
  await expect(page).toHaveURL(/\/fr\/shipping\.html$/);
});
