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

for (const lang of ['en','fr']) {
  test(lang + ' asking-price example shows two non-sale archive records', async ({page}) => {
    await page.goto('/' + lang + '/guides/vintage-cocotte-photo-checklist.html#cc-cocotte-asking-price');
    const section = page.locator('#cc-cocotte-asking-price');
    await expect(section.getByRole('heading', {level: 2})).toBeVisible();
    await expect(section.locator('ol > li')).toHaveCount(3);
    const images = section.getByRole('img');
    await expect(images).toHaveCount(2);
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBeTruthy();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    for (const link of await section.getByRole('link').all()) {
      const url = await link.evaluate(node => node.href);
      expect(url).toContain('/' + lang + '/archive/');
      const response = await page.request.get(url);
      expect(response.ok()).toBeTruthy();
      expect(await response.text()).toContain('class="archive-not-for-sale"');
    }
  });
}
