const fs = require('node:fs');
const path = require('node:path');
const { test: base, expect } = require('@playwright/test');

const test = base.extend({
  browserErrors: [async ({ page, baseURL }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().startsWith(baseURL) && response.status() >= 400) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    await use(errors);
    expect(errors, 'Browser errors and missing local assets').toEqual([]);
  }, { auto: true }]
});

async function catalogItem(page, sold = false) {
  await page.goto(`/en/${sold ? 'sold' : 'index'}.html`);
  const item = await page.evaluate(sold => window.__MANIFEST__.items.find(item =>
    Boolean(item.sold) === sold && item.images.length > 1
  ), sold);
  expect(item, 'The catalog must contain a multi-photo item for this scenario').toBeTruthy();
  return item;
}

async function loadedImage(image) {
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
}

async function checkImageFrame(page, selector = '#mainImage', ratio = 4 / 3) {
  const image = page.locator(selector);
  await loadedImage(image);
  const frame = await image.evaluate(img => ({
    width: img.getBoundingClientRect().width,
    height: img.getBoundingClientRect().height,
    container: img.parentElement.getBoundingClientRect().width,
    fit: getComputedStyle(img).objectFit,
    viewport: innerWidth,
    documentWidth: document.documentElement.scrollWidth
  }));
  expect(frame.width).toBeLessThanOrEqual(frame.container + 1);
  expect(Math.abs(frame.height - frame.width / ratio)).toBeLessThan(1);
  expect(frame.fit).toBe('contain');
  expect(frame.documentWidth).toBeLessThanOrEqual(frame.viewport);
}

async function checkLightbox(page, sources) {
  const lightbox = page.locator('#lightbox');
  const image = page.locator('#lightboxImg');
  await expect(lightbox).toBeVisible();
  await loadedImage(image);
  const dimensions = await image.evaluate(img => ({
    width: img.offsetWidth, height: img.offsetHeight,
    bounds: img.getBoundingClientRect().toJSON(),
    viewportWidth: innerWidth, viewportHeight: innerHeight
  }));
  expect(dimensions.bounds.x).toBeGreaterThanOrEqual(0);
  expect(dimensions.bounds.y).toBeGreaterThanOrEqual(0);
  expect(dimensions.bounds.right).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(dimensions.bounds.bottom).toBeLessThanOrEqual(dimensions.viewportHeight);
  await image.click();
  await expect(image).toHaveClass(/zoomed/);
  expect(await image.evaluate(img => [img.offsetWidth, img.offsetHeight]))
    .toEqual([dimensions.width, dimensions.height]);
  await page.locator('.lightbox-next').click();
  await expect(image).not.toHaveClass(/zoomed/);
  await expect(image).toHaveJSProperty('src', sources[0]);
  await page.keyboard.press('ArrowLeft');
  await expect(image).toHaveJSProperty('src', sources.at(-1));
  await page.keyboard.press('ArrowRight');
  await expect(image).toHaveJSProperty('src', sources[0]);
  await page.keyboard.press('Escape');
  await expect(lightbox).toBeHidden();
}

async function checkItemGallery(page, item) {
  const sources = item.images.map(src => new URL(src, `${new URL(page.url()).origin}/`).href);
  const thumbnails = page.locator('.thumbnails img');
  const image = page.locator('#mainImage');
  await expect(thumbnails).toHaveCount(sources.length);
  for (let index = 0; index < sources.length; index++) {
    await thumbnails.nth(index).click();
    await expect(image).toHaveJSProperty('src', sources[index]);
    await expect(thumbnails.nth(index)).toHaveClass('active');
    await expect(page.locator('.thumbnails img.active')).toHaveCount(1);
    await checkImageFrame(page);
  }
  await image.click();
  await checkLightbox(page, sources);
  await expect(image).toHaveJSProperty('src', sources[0]);
  await expect(thumbnails.first()).toHaveClass('active');
  await expect(page.locator('body')).toHaveCSS('overflow', 'visible');
  await image.click();
  await page.locator('.lightbox-close').click();
  await expect(page.locator('#lightbox')).toBeHidden();
  await expect(page.locator('body')).toHaveCSS('overflow', 'visible');
}

async function checkNavigationScroll(page) {
  const menu = page.locator('body > nav');
  await expect(menu).toHaveCSS('position', 'sticky');
  const nested = page.locator('main nav');
  for (const nav of await nested.all()) {
    await expect(nav).toHaveCSS('position', 'static');
    await expect(nav).toHaveCSS('z-index', 'auto');
  }
  for (const breadcrumb of await page.locator('.breadcrumbs, .guide-breadcrumb').all()) {
    await expect(breadcrumb).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(breadcrumb).toHaveCSS('border-bottom-width', '0px');
    await expect(breadcrumb.locator('ol')).toHaveCSS('list-style-type', 'none');
    await expect(breadcrumb.locator('a').first()).toHaveCSS('color', 'rgb(107, 83, 68)');
    await expect(breadcrumb.locator('a').first()).toHaveCSS('text-decoration-line', 'none');
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveCount(1);
  }
  const before = await nested.evaluateAll(navs => navs.map(nav => nav.getBoundingClientRect().top));
  await page.evaluate(() => scrollTo(0, 600));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const after = await page.evaluate(() => ({
    scroll: scrollY,
    menuTop: document.querySelector('body > nav').getBoundingClientRect().top,
    nested: [...document.querySelectorAll('main nav')].map(nav => nav.getBoundingClientRect().top)
  }));
  expect(Math.abs(after.menuTop)).toBeLessThan(1);
  after.nested.forEach((top, i) => {
    expect(Math.abs(before[i] - top - after.scroll), 'In-page navigation must scroll with the document')
      .toBeLessThan(1);
  });
  return after;
}

test('catalog opens a working, correctly sized permanent item gallery without fetching the manifest', async ({ page }) => {
  const item = await catalogItem(page);
  const manifestRequests = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('/manifest.json')) manifestRequests.push(request.url());
  });
  await page.locator(`.item-card[href="collection/${item.id}.html"]`).click();
  await expect(page).toHaveURL(new RegExp(`/en/collection/${item.id}\\.html$`));
  await checkItemGallery(page, item);
  expect(manifestRequests).toEqual([]);
});

for (const locale of ['', 'en/', 'fr/']) {
  test(`legacy ${locale || 'root/'}item URL moves to the same-language permanent page`, async ({ page }) => {
    const item = await catalogItem(page);
    const lang = locale === 'fr/' ? 'fr' : 'en';
    await page.goto(`/${locale}item.html?id=${encodeURIComponent(item.id)}&utm_source=newsletter#photos`);
    await expect(page).toHaveURL(new RegExp(`/${lang}/collection/${item.id}\\.html\\?utm_source=newsletter#photos$`));
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await checkItemGallery(page, item);
  });
}

test('legacy item URL with an unknown id still renders the not-found state', async ({ page }) => {
  await page.goto('/item.html?id=no-such-piece');
  await expect(page).toHaveURL(/\/item\.html\?id=no-such-piece$/);
  await expect(page.locator('.empty-state')).toBeVisible();
});

for (const sold of [false, true]) {
  test(`${sold ? 'sold' : 'available'} item breadcrumbs are styled, scroll away, and link to the correct catalog`, async ({ page }) => {
    const item = await catalogItem(page, sold);
    await page.locator(`.item-card[href="collection/${item.id}.html"]`).click();
    await checkImageFrame(page);
    const breadcrumbs = page.locator('.breadcrumbs');
    await expect(breadcrumbs.locator('li')).toHaveCount(3);
    // Available pieces sit under their shop collection page when they have one.
    const listHref = await breadcrumbs.locator('a').nth(1).getAttribute('href');
    if (sold) expect(listHref).toBe('../sold.html');
    else expect(listHref).toMatch(/^\.\.\/(index|shop\/[a-z-]+)\.html$/);
    const after = await checkNavigationScroll(page);
    expect(after.nested[0]).toBeLessThan(0);
    await page.evaluate(() => scrollTo(0, 0));
    await breadcrumbs.locator('a').nth(1).click();
    await expect(page).toHaveURL(new RegExp(`/en/${listHref.slice(3).replace('.', '\\.')}$`));
  });
}

for (const locale of ['en', 'fr']) {
  test(`${locale} cast iron maker photos load from the existing item covers`, async ({ page }) => {
    await page.goto(`/${locale}/guides/european-enamelled-cast-iron-makers.html`);
    for (const maker of ['cousances', 'staub', 'invicta', 'fontignac']) {
      const image = page.locator(`[aria-labelledby="maker-${maker}"] > .guide-split > .guide-split-figure img`);
      await expect(image).toHaveCount(1);
      await image.scrollIntoViewIfNeeded();
      await loadedImage(image);
      await expect(image).toHaveAttribute('src', /^\.\.\/\.\.\/items\/[^/]+\/cover\.jpg$/);
    }
    await expect(page.locator('.guide-figure-pending')).toHaveCount(0);
  });

  test(`${locale} guide index related links stay inside their cards and remain clickable`, async ({ page, isMobile }) => {
    for (const width of isMobile ? [393] : [560, 900, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}/guides/`);
      const related = page.locator('.guide-index-card-related');
      expect(await related.count()).toBeGreaterThan(0);
      for (const section of await related.all()) {
        const bounds = await section.evaluate(element => {
          const card = element.closest('.guide-index-card');
          const rect = element.getBoundingClientRect();
          const parent = card.getBoundingClientRect();
          return {
            top: rect.top, bottom: rect.bottom,
            cardTop: parent.top, cardBottom: parent.bottom,
            overlaps: [...document.querySelectorAll('.guide-index-card')]
              .filter(other => other !== card)
              .some(other => {
                const sibling = other.getBoundingClientRect();
                return rect.left < sibling.right && rect.right > sibling.left &&
                  rect.top < sibling.bottom && rect.bottom > sibling.top;
              })
          };
        });
        expect(bounds.top).toBeGreaterThanOrEqual(bounds.cardTop);
        expect(bounds.bottom).toBeLessThanOrEqual(bounds.cardBottom + 1);
        expect(bounds.overlaps).toBe(false);
        for (const link of await section.locator('a').all()) {
          await link.click({ trial: true });
        }
      }
      const link = related.locator('a').first();
      const destination = new URL(await link.getAttribute('href'), page.url()).href;
      await link.click();
      await expect(page).toHaveURL(destination);
      await expect(page.locator('h1')).toBeVisible();
    }
  });

  test(`${locale} guide breadcrumbs and period navigation scroll normally`, async ({ page }) => {
    const directory = path.join(__dirname, '../..', locale, 'guides');
    for (const file of fs.readdirSync(directory).filter(file => file.endsWith('.html'))) {
      await page.goto(`/${locale}/guides/${file}`);
      await checkNavigationScroll(page);
    }
  });

  test(`${locale} catalog category filters remain non-sticky and usable`, async ({ page }) => {
    for (const file of ['index.html', 'sold.html']) {
      await page.goto(`/${locale}/${file}`);
      await expect(page.locator('.item-card').first()).toBeVisible();
      const chips = page.locator('.category-chip');
      await chips.nth(1).click();
      await expect(chips.nth(1)).toHaveClass(/active/);
      await expect(page.locator('.item-card').first()).toBeVisible();
      await chips.first().click();
      await expect(chips.first()).toHaveClass(/active/);
      await checkNavigationScroll(page);
    }
  });

  test(`${locale} curated galleries preserve their frames, controls, and modal scroll locking`, async ({ page, isMobile }) => {
    await page.goto(`/${locale}/${locale === 'en' ? 'curatedselection' : 'curated-selection'}.html`);
    const items = await page.evaluate(() => window._selection);
    expect(items.length).toBeGreaterThan(0);
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      expect(item.images.length).toBeGreaterThan(0);
      await page.locator(`.curated-card[data-index="${index}"] summary`).click();
      const modal = page.locator('#sel-modal');
      const image = modal.locator('#selMainImage');
      await expect(modal).toHaveAttribute('aria-hidden', 'false');
      await checkImageFrame(page, '#selMainImage', isMobile ? 4 / 3 : 4 / 5);
      const sources = item.images.map(src => new URL(`../${src}`, page.url()).href);
      if (sources.length > 1) {
        const thumbnails = modal.locator('.sel-thumbnails img');
        await expect(thumbnails).toHaveCount(sources.length);
        await thumbnails.last().click();
        await expect(image).toHaveJSProperty('src', sources.at(-1));
        await loadedImage(image);
        await modal.locator('.sel-arrow-next').click();
        await expect(image).toHaveJSProperty('src', sources[0]);
        await modal.locator('.sel-arrow-prev').click();
        await expect(image).toHaveJSProperty('src', sources.at(-1));
      }
      await image.click();
      await checkLightbox(page, sources);
      await expect(modal).toBeVisible();
      await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
      await page.keyboard.press('Escape');
      await expect(modal).toHaveAttribute('aria-hidden', 'true');
      await expect(page.locator('body')).toHaveCSS('overflow', 'visible');
    }
  });
}

test('permanent item content and breadcrumb navigation work without JavaScript', async ({ page, browser }) => {
  const item = await catalogItem(page);
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: page.viewportSize(),
    baseURL: new URL(page.url()).origin
  });
  try {
    const staticPage = await context.newPage();
    await staticPage.goto(`/en/collection/${item.id}.html`);
    await expect(staticPage.locator('h1')).toHaveText(item.title);
    await checkImageFrame(staticPage);
    await checkNavigationScroll(staticPage);
    await staticPage.locator('.breadcrumbs a').first().click();
    await expect(staticPage).toHaveURL(new URL('/', page.url()).href);
    await expect(staticPage.locator('html')).toHaveAttribute('lang', 'en');
  } finally {
    await context.close();
  }
});


// The maker overview still tests exactly one original cover for each maker.
// Archive comparison photographs have their own route and image contract.
for(const javaScriptEnabled of [true,false]) {
  test.describe(`cocotte number evidence (JavaScript ${javaScriptEnabled ? 'on' : 'off'})`, () => {
    test.use({javaScriptEnabled});
    for(const locale of ['en','fr']) {
      test(`${locale} three archive views load and comparison links resolve`, async ({page}) => {
        const guide = `/${locale}/guides/european-enamelled-cast-iron-makers.html`;
        const anchor = '#cc-cocotte-number-locations';
        const records = [
          ['cocotte-listed-ref-28-ad46b90abd',1],
          ['pale-green-round-cocotte-with-dark-arched-lid-grip',3],
          ['round-chartreuse-cocotte-flat-ended-handles',3]
        ];
        await page.goto(guide);
        const origin = new URL(page.url()).origin;
        const block = page.locator(anchor);
        await expect(block.locator('figure')).toHaveCount(records.length);
        for(let i=0;i<records.length;i++) {
          const [id,view] = records[i];
          const figure = block.locator('figure').nth(i);
          const image = figure.locator('img');
          const asset = `../../img/archive-specimens/${id}/view-${view}`;
          await image.scrollIntoViewIfNeeded();
          await loadedImage(image);
          await expect(image).toHaveAttribute('src',asset+'-small.webp');
          await expect(figure.locator('a').first()).toHaveAttribute('href',asset+'.webp');
          const record = figure.locator('figcaption a');
          await expect(record).toHaveAttribute('href',`../archive/${id}.html`);
          await record.click();
          await expect(page).toHaveURL(new RegExp(`/${locale}/archive/${id}\\.html$`));
          await expect(page.locator('.archive-not-for-sale')).toBeVisible();
          await page.goto(guide);
        }
        for(const [route,target] of [
          ['archive/reference-archive-cocottes.html','#cc-cocotte-recorded-measurements'],
          ['guides/le-creuset-dating-guide.html','#dating-step-3']
        ]) {
          await block.locator(`a[href="../${route}${target}"]`).click();
          await expect(page).toHaveURL(origin+'/'+locale+'/'+route+target);
          const reciprocal = page.locator(`a[href="../guides/european-enamelled-cast-iron-makers.html${anchor}"]`);
          await expect(reciprocal).toHaveCount(1);
          await reciprocal.click();
          await expect(page).toHaveURL(new RegExp(`/${locale}/guides/european-enamelled-cast-iron-makers\\.html${anchor}$`));
          await expect(block).toBeVisible();
        }
      });
    }
  });
}
