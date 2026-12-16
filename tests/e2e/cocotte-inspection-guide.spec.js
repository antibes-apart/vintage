'use strict';
const {test, expect}=require('@playwright/test');

for (const lang of ['en','fr']) {
  test(lang+' cocotte photo guide is reachable and links to non-sale archive records', async ({page})=>{
    const route=`/${lang}/guides/vintage-cocotte-photo-checklist.html`;
    await page.goto(`/${lang}/guides/`);
    await page.locator('a[href="vintage-cocotte-photo-checklist.html"]').click();
    await expect(page).toHaveURL(new RegExp(route.replace('.','\\.')+'$'));
    await expect(page.getByRole('heading',{level:1})).toBeVisible();
    for(const [zone,n] of [['interior',1],['rim',2],['base',2],['lid',1]]) {
      const row=page.locator('#photo-'+zone);
      await expect(row.getByRole('heading',{level:3})).toBeVisible();
      await expect(row.getByRole('img')).toHaveCount(n);
      for(const img of await row.getByRole('img').all()) {
        await expect(img).toHaveAttribute('src',/^https:\/\/images\.cookandcollect\.eu\/archive\//);
        await expect(img).toHaveAttribute('alt',/\S/);
      }
    }
    await expect(page.locator('blockquote')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    await page.locator('#photo-rim').getByRole('link').click();
    await expect(page).toHaveURL(/\/archive\/nomar-paul-bocuse-oval-automijoteur-cocotte-in-matte-black-157cad\.html$/);
    await expect(page.locator('.archive-not-for-sale')).toBeVisible();
  });
}
