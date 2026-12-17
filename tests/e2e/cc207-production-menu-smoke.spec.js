'use strict';

// Temporary test branch only. Run Tests via workflow_dispatch after the #207 Pages
// deployment. This sends public GETs to Cook & Collect; it never submits a form.
const {test, expect} = require('@playwright/test');
const origin = 'https://cookandcollect.eu';
const agent = 'https://chatgpt.com/b/cookandcollect-eu';

for (const locale of ['en', 'fr']) {
  for (const route of ['index.html', 'guides/']) {
    test(`#207 production ${locale}/${route} menu opens official ChatGPT link`, async ({page, request}, testInfo) => {
      test.setTimeout(155_000);
      const source = `${origin}/${locale}/${route}`;
      const marker = /<li\s+data-cc-business-agent\b[^>]*>\s*<a\s+href="https:\/\/chatgpt\.com\/b\/cookandcollect-eu"/;
      // Do not exercise the menu on a pre-release response. Stop on access denial.
      const deadline = Date.now() + 105_000;
      let ready = false;
      while (!ready && Date.now() < deadline) {
        const response = await request.get(source, {timeout: 10_000});
        expect([401, 403, 429]).not.toContain(response.status());
        ready = response.ok() && marker.test(await response.text());
        if (!ready) await new Promise(resolve => setTimeout(resolve, 7500));
      }
      expect(ready, 'Production #207 navigation did not appear before timeout').toBe(true);

      const mobile = testInfo.project.name === 'mobile-chromium';
      if (mobile) await page.setViewportSize({width: 320, height: 800});
      // Exact final URL is intercepted only to inspect navigation independently of login.
      await page.route(url => url.href === agent, route => route.fulfill({
        status: 200, contentType: 'text/html', body: '<title>Exact official agent href reached</title>'
      }));
      expect((await page.goto(source, {waitUntil:'domcontentloaded'})).ok()).toBe(true);
      expect(new URL(page.url()).origin).toBe(origin);
      const menu = page.locator('.nav-inner .nav-links');
      const link = menu.getByRole('link', {name:'ChatGPT', exact:true});
      const guides = menu.locator('li:has(+ li[data-cc-business-agent]) > a');
      await expect(guides).toHaveText('Guides');
      const guidesUrl = new URL(await guides.getAttribute('href'), page.url());
      expect(guidesUrl.origin).toBe(origin);
      expect(guidesUrl.pathname.replace(/index\.html$/, '')).toBe('/'+locale+'/guides/');
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', agent);
      expect(await link.evaluate(el => {
        const rect=el.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= document.documentElement.clientWidth;
      })).toBe(true);
      if (mobile) await link.tap();
      else {
        await guides.focus();
        await page.keyboard.press('Tab');
        await expect(link).toBeFocused();
        await page.keyboard.press('Enter');
      }
      await expect(page).toHaveURL(agent);
      await expect(page).toHaveTitle('Exact official agent href reached');
    });
  }
}
