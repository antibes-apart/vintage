const {test, expect} = require('@playwright/test');

for (const locale of ['en','fr']) {
  test(`archive enquiry remains a deliberate non-sale action in ${locale}`, async ({page}) => {
    const slug = 'le-creuset-cocotte-listed-ref-24-7733c6868a';
    await page.goto('/'+locale+'/archive/'+slug+'.html');
    const status = page.locator('.archive-not-for-sale');
    const block = page.locator('[data-archive-reference-enquiry]');
    const link = block.getByRole('link', {name: locale==='fr'?'Demander une pièce similaire sur WhatsApp':'Ask about a similar piece on WhatsApp'});
    await expect(status).toBeVisible();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('target','_blank');
    await expect(link).toHaveAttribute('aria-describedby','cc-archive-enquiry-note');
    const href = new URL(await link.getAttribute('href'));
    expect(href.origin).toBe('https://wa.me');
    expect(href.pathname).toBe('/33627335434');
    expect(href.searchParams.get('text')).toContain('https://cookandcollect.eu/'+locale+'/archive/'+slug+'.html');
    expect(await link.evaluate(a => a.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
    // Inspect the destination without dispatching a message or visiting WhatsApp.
    await page.goto('/'+locale+'/archive/cocotte-listed-ref-24-cdcbf67374.html');
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
    await expect(block).toHaveCount(0);
  });
}
