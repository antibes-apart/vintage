const { test, expect } = require('@playwright/test');
const { route } = require('../../guide-pilot.json');

test('Dutch Cousances guide is discoverable and fits a narrow screen', async ({ page }) => {
  await page.goto('/en/guides/');
  const guideLink = page.getByRole('link', {name: 'Cousances Doufeu herkennen en kiezen'});
  await expect(guideLink).toBeVisible();
  await guideLink.click();
  await expect(page).toHaveURL(new RegExp('/' + route.replace('.', '[.]') + '$'));
  await expect(page.getByRole('heading', {level: 1})).toHaveText('Een vintage Cousances Doufeu herkennen en kiezen');
  await expect(page.getByText('Richtprijs:', {exact: false})).toBeVisible();
  await expect(page.getByRole('link', {name: /bekijken \(Engels\)$/})).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth));
  await page.goto('/fr/guides/');
  await expect(page.getByRole('link', {name: 'Cousances Doufeu herkennen en kiezen'})).toHaveAttribute('lang', 'nl');
});
