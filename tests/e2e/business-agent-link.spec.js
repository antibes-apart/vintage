'use strict';

const {test, expect}=require('@playwright/test');
const publicUrl='https://chatgpt.com/b/cookandcollect-eu';
const routes=["/","/en/index.html","/fr/index.html","/en/guides/","/fr/guides/","/en/archive/reference-archive-cocottes.html","/fr/archive/reference-archive-cocottes.html","/en/collection/vintage-le-creuset-cast-iron-cocotte-rare-floral-d.html","/fr/collection/vintage-le-creuset-cast-iron-cocotte-rare-floral-d.html"];

for (const route of routes) {
  test(route+': official agent is discoverable in the responsive site menu',async({page},testInfo)=>{
    if (testInfo.project.name==='mobile-chromium') await page.setViewportSize({width:320,height:800});
    await page.route(publicUrl, interception=>interception.fulfill({
      status:200, contentType:'text/html', body:'<title>Agent link navigation fixture</title>'
    }));
    expect((await page.goto(route)).ok()).toBe(true);
    const nav=page.locator('.nav-inner .nav-links');
    const link=nav.getByRole('link',{name:'ChatGPT',exact:true});
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href',publicUrl);
    const guides=nav.locator('li:has(+ li[data-cc-business-agent]) > a');
    await expect(guides).toHaveText('Guides');
    const guidesUrl=new URL(await guides.getAttribute('href'), page.url());
    const locale=route.startsWith('/fr/') ? 'fr' : 'en';
    expect(guidesUrl.origin).toBe(new URL(page.url()).origin);
    expect(guidesUrl.pathname.replace(/index\.html$/, '')).toBe('/'+locale+'/guides/');
    const navFits=await nav.evaluate(el=>[...el.querySelectorAll('li')].every(item=>{
      const r=item.getBoundingClientRect();
      return r.left>=0 && r.right<=document.documentElement.clientWidth;
    }));
    expect(navFits).toBe(true);
    if (testInfo.project.name==='mobile-chromium') {
      await link.tap();
    } else {
      await guides.focus();
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await page.keyboard.press('Enter');
    }
    await expect(page).toHaveURL(publicUrl);
  });
}
