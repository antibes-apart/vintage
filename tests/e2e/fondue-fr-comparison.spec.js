const { test, expect } = require('@playwright/test');
test('the French foldout reveals three product links and does not hide the stock jump', async ({page}) => {
  await page.goto('/fr/shop/vintage-le-creuset.html');
  const box = page.locator('#comparer-services-fondue');
  await expect(box.getByRole('link', {name:'Fondue Bourguignonne 6420'})).toBeHidden();
  await box.locator('summary').click();
  await expect(box.getByRole('link')).toHaveCount(3);
  const card = box.getByRole('link', {name:'Fondue Bourguignonne 6420'});
  await expect(card).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBeTruthy();
  await card.click();
  await expect(page).toHaveURL(/\/fr\/collection\/vintage-le-creuset-fondue-bourguignonne-set-6420-c\.html$/);
  await expect.poll(() => page.evaluate(() => (window.dataLayer || []).some(r =>
    r.event === 'view_item' && r.list === 'category:fondue-comparison' &&
    r.item_id === 'vintage-le-creuset-fondue-bourguignonne-set-6420-c'
  ))).toBe(true);
  await page.goBack();
  await page.getByRole('link',{name:'Voir les pièces disponibles'}).click();
  await expect(page).toHaveURL(/#pieces-disponibles$/);
});
