const {test, expect} = require('@playwright/test');
const {eligibleProducts, publishedStockSnapshot} = require('../../scripts/commerce/internal-ads.cjs');

const SITE = 'https://cookandcollect.eu';
const ENQUIRY_PREVIEW = 'http://127.0.0.1:9/api';
const pricePattern = /^\s*(\d+(?:[.,]\d{1,2})?)\s*€\s*$/;
const owners = {
  en: {guide: 'vintage-le-creuset-fondue-sets', category: 'Fondues', maker: 'le-creuset'},
  fr: {guide: 'cocotte-cousances-24-dimensions', category: 'Cocottes', maker: 'cousances'}
};
const labels = {
  en: ['Enquire to Purchase', 'Make an Offer', /No payment is taken now/, /non-binding proposal/],
  fr: ['Demande d’achat', 'Faire une offre', /Aucun paiement maintenant/, /proposition sans engagement/]
};

async function guardRequests(context, baseURL) {
  const requests = {whatsapp: [], writes: [], enquiry: []};
  await context.route('**/*', route => {
    const request = route.request();
    const target = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method())) {
      requests.writes.push(request.method());
      return route.abort();
    }
    if (target.origin === new URL(ENQUIRY_PREVIEW).origin) requests.enquiry.push(target.pathname);
    if (target.origin === new URL(baseURL).origin) return route.continue();
    if (target.origin === 'https://wa.me') {
      requests.whatsapp.push(target.href);
      return route.fulfill({contentType: 'text/html', body: '<title>Local WhatsApp destination check</title>'});
    }
    return route.abort();
  });
  return requests;
}

async function verifyOffer(page, item, locale, sold) {
  const route = `/${locale}/collection/${item.id}.html`;
  const canonical = SITE + route;
  const alternate = locale === 'en' ? 'fr' : 'en';
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
  await expect(page.locator(`link[hreflang="${alternate}"]`))
    .toHaveAttribute('href', `${SITE}/${alternate}/collection/${item.id}.html`);
  await expect(page.locator('.item-price')).toHaveText(item.price);
  const nodes = await page.locator('script[type="application/ld+json"]').allTextContents();
  const product = nodes.map(text => JSON.parse(text)).find(node => node['@type'] === 'Product');
  expect(product).toMatchObject({
    sku: item.id, url: canonical,
    offers: {
      '@type': 'Offer', url: canonical, priceCurrency: 'EUR',
      availability: sold ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock'
    }
  });
  expect(Number(product.offers.price)).toBe(Number(item.price.match(pricePattern)[1].replace(',', '.')));
  return canonical;
}

async function verifyDraft(page, action, canonical, item, includePrice) {
  const href = await action.getAttribute('href');
  const target = new URL(href);
  expect(target.origin).toBe('https://wa.me');
  expect(target.pathname).toMatch(/^\/\d+$/);
  const text = target.searchParams.get('text');
  expect(text).toContain(canonical);
  expect(text).toContain(await page.locator('body').getAttribute('data-item-title'));
  if (includePrice) expect(text).toContain(item.price);
  else expect(text).not.toContain(item.price);
  const [popup] = await Promise.all([page.waitForEvent('popup'), action.click()]);
  await expect(popup).toHaveURL(href);
  await expect(popup).toHaveTitle('Local WhatsApp destination check');
  await popup.close();
  return href;
}

for (const locale of ['en', 'fr']) {
  test(`${locale}: asking price, enquiry and offer dialogs, and WhatsApp routes agree without submitting`, async ({context, page, baseURL}) => {
    const requests = await guardRequests(context, baseURL);
    const {items} = await (await page.request.get('/manifest.json')).json();
    const regular = items.filter(item => !item.curated && pricePattern.test(item.price));
    const available = regular.find(item => item.sold === false && item.directSale === true);
    const sold = regular.find(item => item.sold === true);
    test.skip(!available || !sold, 'The catalogue needs priced regular available and sold examples for this journey.');
    const preview = '?enquiry_api=' + encodeURIComponent(ENQUIRY_PREVIEW);
    const route = `/${locale}/collection/${available.id}.html`;
    expect((await page.goto(route + preview)).ok()).toBeTruthy();
    const canonical = await verifyOffer(page, available, locale, false);
    const dialog = page.locator('dialog.enquiry-dialog');
    for (const [index, kind] of ['purchase', 'offer'].entries()) {
      const action = page.locator(`[data-enquiry="${kind}"]`);
      await expect(action).toHaveText(labels[locale][index]);
      await action.click();
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('.enquiry-title')).toHaveText(labels[locale][index]);
      await expect(dialog.locator('.enquiry-item-meta')).toContainText(available.price);
      await expect(dialog.locator('.enquiry-item-meta')).toContainText(available.id);
      await expect(dialog.locator('.enquiry-notice')).toHaveText(labels[locale][index + 2]);
      if (kind === 'offer') await expect(dialog.locator('.enquiry-offer-row')).toBeVisible();
      else await expect(dialog.locator('.enquiry-offer-row')).toBeHidden();
      const {x, width} = await dialog.boundingBox();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(page.viewportSize().width + 1);
      await dialog.locator('.enquiry-close').click();
      await expect(dialog).toBeHidden();
    }
    const intentEvents = await page.evaluate(() => (window.dataLayer ?? []).map(entry => entry.event));
    expect(intentEvents).toEqual(expect.arrayContaining(['begin_purchase_enquiry', 'begin_make_offer']));
    expect(intentEvents).not.toContain('submit_purchase_enquiry');
    expect(intentEvents).not.toContain('submit_make_offer');

    const shipping = await page.locator('.shipping-note a').getAttribute('href');
    const shippingURL = new URL(shipping, page.url());
    expect(shippingURL.pathname).toBe(`/${locale}/shipping.html`);
    expect((await page.request.get(shippingURL.href)).ok()).toBeTruthy();

    // Disable enhancement through the normal build default and inspect the two prefilled GET destinations.
    await page.goto(route);
    const purchaseLink = await verifyDraft(page, page.locator('[data-enquiry="purchase"]'), canonical, available, true);
    const offerLink = await verifyDraft(page, page.locator('[data-enquiry="offer"]'), canonical, available, true);
    expect(purchaseLink).not.toBe(offerLink);
    expect(requests.whatsapp).toHaveLength(2);

    expect((await page.goto(`/${locale}/collection/${sold.id}.html` + preview)).ok()).toBeTruthy();
    const soldCanonical = await verifyOffer(page, sold, locale, true);
    await expect(page.locator('.sold-note')).toBeVisible();
    await expect(page.locator('[data-enquiry], dialog.enquiry-dialog')).toHaveCount(0);
    await verifyDraft(page, page.locator('[data-similar-piece-enquiry] a'), soldCanonical, sold, false);
    expect(requests.whatsapp).toHaveLength(3);
    expect(requests.enquiry).toEqual([]);
    expect(requests.writes).toEqual([]);
  });

  test(`${locale}: existing guide placement shows only matching regular available catalogue cards`, async ({context, page, baseURL}) => {
    const requests = await guardRequests(context, baseURL);
    const owner = owners[locale];
    const feedPath = '/internal-ads-catalogue.json';
    const response = page.waitForResponse(result => new URL(result.url()).pathname === feedPath);
    await page.goto(`/${locale}/guides/${owner.guide}.html`);
    const catalogue = await (await response).json();
    const placement = page.locator('[data-cc-cro-shared]');
    const excluded = ((await placement.getAttribute('data-cc-cro-exclude')) ?? '').split(',');
    const now = Date.now();
    const snapshot = publishedStockSnapshot(catalogue, now);
    const matching = eligibleProducts(catalogue, snapshot, {locale, now}).filter(product =>
      product.category === owner.category && product.maker === owner.maker && !excluded.includes(product.id));
    await expect(placement.locator('.cc-cro-card')).toHaveCount(Math.min(2, matching.length));
    for (const card of await placement.locator('.cc-cro-card').all()) {
      const href = await card.getAttribute('href');
      expect(href).toMatch(new RegExp(`^/${locale}/collection/[a-z0-9-]+\\.html$`));
      const id = href.split('/').at(-1).slice(0, -5);
      expect(excluded).not.toContain(id);
      const item = catalogue.items.find(candidate => candidate.id === id);
      expect(item).toMatchObject({
        sold: false, directSale: true, category: owner.category, catalogBrand: owner.maker
      });
      expect(item.curated).not.toBe(true);
      expect(catalogue.selection.some(candidate => candidate.id === id)).toBe(false);
      await expect(card.locator('.cc-cro-card-name')).not.toBeEmpty();
      await expect(card.locator('strong')).not.toBeEmpty();
      await expect(card.locator('img')).toHaveAttribute('src', /.+/);
      expect((await page.request.get(href)).ok()).toBeTruthy();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(requests.writes).toEqual([]);
  });
}
