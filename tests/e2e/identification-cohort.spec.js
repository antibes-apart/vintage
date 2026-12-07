const { test, expect } = require('@playwright/test');
const maker = 'guides/european-enamelled-cast-iron-makers.html';
const font = 'collection/cocotte-fontignac-vintage-31-cm-fonte-maille.html';
const model = 'collection/le-creuset-vintage-cast-iron-casserole-model-f-ena.html';

test('Cousances and Fontignac evidence coexist in the existing French guide', async ({page}) => {
  await page.goto('/fr/' + maker);
  const c = page.locator('#cousances-modele-16');
  await expect(c).toBeVisible();
  await expect(c.locator('..').getByRole('link')).toHaveCount(2);
  expect(await c.locator('..').evaluate(e => e.scrollWidth <= e.clientWidth)).toBeTruthy();
  const g = page.locator('#maker-fontignac').locator('..');
  await expect(g.getByText('Duroplast', {exact:false})).toBeVisible();
  await g.getByRole('link',{name:'Voir la cocotte photographiée'}).click();
  await expect(page).toHaveURL(new RegExp('/fr/'+font.replace('.', '[.]')+'$'));
  await expect(page.getByText('environ 31 cm de long sur 24 à 25 cm', {exact:false})).toBeVisible();
  await expect(page.getByRole('link',{name:'Demande d’achat'})).toBeVisible();
});

test('English product preserves its real enquiry entry and shows Model F evidence', async ({page}) => {
  await page.goto('/en/' + model);
  await expect(page.getByRole('heading', {name:/Model F/})).toBeVisible();
  await expect(page.getByText('letter F is visible under the lid',{exact:false})).toBeVisible();
  await expect(page.getByRole('link',{name:'Enquire to Purchase'})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBeTruthy();
  await page.goto('/en/' + maker);
  await expect(page.locator('#cousances-modele-16')).toHaveCount(0);
  await expect(page.locator('#maker-fontignac').locator('..').getByText('Duroplast',{exact:false})).toBeVisible();
});
