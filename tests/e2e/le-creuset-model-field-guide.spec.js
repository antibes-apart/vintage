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

test.describe('Museum comparator without JavaScript', () => {
  test.use({javaScriptEnabled: false});
  for (const lang of ['fr','en']) {
    test(`${lang}: La Mama evidence and local archive anchor remain usable`, async ({page}) => {
      await page.goto(`/${lang}/guides/vintage-le-creuset.html#cc-le-creuset-model-field-guide`);
      const card = page.locator('[data-cc-model="la-mama"]');
      const evidence = card.locator('#cc-la-mama-smithsonian');
      await expect(evidence).toContainText(lang === 'fr' ? '22 × 33 × 26,5 cm' : '22 × 33 × 26.5 cm');
      await expect(evidence).toContainText('Julia Child');
      await expect(evidence).toContainText(lang === 'fr' ? 'ne peut être transposée' : 'cannot be transferred');
      await expect(card.locator('a[href="https://americanhistory.si.edu/collections/object/nmah_1001137"]')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
      await card.locator('a[href="#cc-la-mama-photo"]').click();
      await expect(page).toHaveURL(/#cc-la-mama-photo$/);
      await expect(page.locator('#cc-la-mama-photo')).toBeVisible();
    });
  }
});

test.describe('La Mama sold reference gallery without JavaScript', () => {
  test.use({javaScriptEnabled: false});
  for (const lang of ['fr','en']) {
    test(`${lang}: collector reaches the sold cocotte gallery from the model evidence`, async ({page}) => {
      const id = 'vintage-le-creuset-la-mama-cocotte-by-enzo-mari-si';
      await page.goto(`/${lang}/guides/vintage-le-creuset.html#cc-le-creuset-model-field-guide`);
      const link = page.locator(`[data-cc-model="la-mama"] a[href="../collection/${id}.html"]`);
      await expect(link).toHaveCount(1);
      await expect(link).toContainText(lang === 'fr' ? 'vendue (référence)' : 'sold La Mama cocotte (reference)');
      await link.click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/collection/${id}\\.html$`));
      await expect(page.locator('body')).toHaveAttribute('data-purchasable','false');
      await expect(page.locator('[data-enquiry="purchase"],[data-enquiry="offer"]')).toHaveCount(0);
    });
  }
});

for (const javascript of [true,false]) {
 test.describe(`Doufeu primary literature navigation JS=${javascript}`,()=>{
  test.use({javaScriptEnabled:javascript});
  for(const lang of ['en','fr']) {
   test(`${lang}: collector reaches dated original sources from the Doufeu model card`,async({page})=>{
    await page.goto(`/${lang}/guides/vintage-le-creuset.html#doufeu-water-lid`);
    await page.locator('#doufeu-water-lid a[href="le-creuset-dating-guide.html#dating-doufeu-period-evidence"]').click();
    await expect(page).toHaveURL(/#dating-doufeu-period-evidence$/);
    const entry=page.locator('#dating-doufeu-period-evidence + dd');
    await expect(entry.locator('a')).toHaveCount(6);
    await expect(entry).toContainText('1933');
    await expect(entry).toContainText('1992');
    await expect(entry).toContainText(lang==='en'?'features alone cannot date your piece':'ces seuls traits ne permettent donc pas de dater votre pièce');
    await expect(entry.locator('a[href="https://resolver.kb.nl/resolve?urn=ABCDDD:010822351:mpeg21:p041"]')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
   });
  }
 });
}

for (const lang of ['en','fr']) {
 test(`${lang}: collector sees both anniversary and 2014 Coquelle references without ambiguity`,async({page})=>{
  await page.goto(`/${lang}/guides/vintage-le-creuset.html`);
  const evidence=page.locator('p').filter({has:page.locator('a[href="https://www.ars-metallica.fr/wp-content/uploads/2019/01/or-blanc_fonte-emailV1.pdf#page=20"]')});
  await expect(evidence).toHaveCount(1);
  await expect(evidence).toBeVisible();
  await expect(evidence.locator('a[href="https://www.designweek.co.uk/issues/18-august-2005/le-creuset-launches-limited-edition-1950s-kitchen-classic/"]')).toBeVisible();
  await expect(evidence).toContainText('2005');
  await expect(evidence).toContainText('2014');
  await expect(evidence).toContainText(lang==='en'?'shows no exterior underside':'ne montre pas le dessous extérieur');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 });
}
