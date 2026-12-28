const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { renderModelGuide } = require('../scripts/pseo/le-creuset-model-field-guide.cjs');

const section = 'cc-le-creuset-model-field-guide';
const models = ['la-mama', 'coquelle', 'doufeu', 'futura'];
const read = file => fs.readFileSync(file, 'utf8');
const readSitemap = read('sitemap.xml');
const locales = ['fr', 'en'];
for (const locale of locales) {
  const pillar = `${locale}/guides/vintage-le-creuset.html`;
  const dating = `${locale}/guides/le-creuset-dating-guide.html`;
  test(`${locale}: built guide has one evidence panel with exactly the reviewed models`, () => {
    const html = read(pillar);
    assert.equal(html.split(`id="${section}"`).length, 2);
    const panel = html.match(new RegExp(`<section class="guide-section" id="${section}"[\\s\\S]+?</section>`))[0];
    assert.deepEqual([...panel.matchAll(/data-cc-model="([^"]+)"/g)].map(([,id]) => id), models);
    assert.doesNotMatch(panel, /curated|sélection|item\.html\?id|price|€|in stock|disponible/i);
    assert.match(panel, locale === 'fr' ? /anses sculptées/ : /sculpted side handles/);
  });
  test(`${locale}: all evidence links and the reciprocal dating link resolve`, () => {
    const panel = renderModelGuide(locale);
    for (const [, href] of panel.matchAll(/href="([^"]+)"/g)) {
      if (href.startsWith('https://')) {
        assert.ok([
          'https://digitize.gp.lib.mi.us/history/newspapers/grossePointeNews/year_ranges/1960s/1963/pdf/1963-03-14.pdf#page=17',
          'https://americanhistory.si.edu/collections/object/nmah_1001137'
        ].includes(href), href);
        continue;
      }
      const [target, fragment] = href.split('#');
      const file = target ? path.join(path.dirname(pillar), target) : pillar;
      const html = read(file);
      if (fragment) assert.equal(html.split(`id="${fragment}"`).length, 2, href);
      if (target.startsWith('../collection/')) {
        const id = path.basename(target, '.html');
        assert.ok(!fs.existsSync(`selection/${id}/info.json`));
        assert.ok(fs.existsSync(`items/${id}/cover.jpg`));
        assert.match(html, /rel="canonical"/);
      }
    }
    assert.ok(read(dating).includes(`href="vintage-le-creuset.html#${section}"`));
    assert.doesNotMatch(read(dating), /data-cc-model=/);
  });
  test(`${locale}: La Mama museum measurements remain specific to the museum specimen`, () => {
    const html = read(pillar);
    assert.equal(html.split('id="cc-la-mama-smithsonian"').length, 2);
    const card = html.match(/<article class="guide-preview-card" data-cc-model="la-mama">[\s\S]+?<\/article>/)[0];
    assert.match(card, /2001\.0253\.0709/);
    assert.match(card, /Julia Child/);
    assert.match(card, /1976/);
    assert.ok(card.includes(locale === 'fr' ? '22 × 33 × 26,5 cm' : '22 × 33 × 26.5 cm'));
    assert.match(card, locale === 'fr' ? /dimensions hors tout/ : /overall measurements/);
    assert.match(card, locale === 'fr' ? /ne peut être transposée/ : /cannot be transferred/);
    assert.match(card, /href="https:\/\/americanhistory\.si\.edu\/collections\/object\/nmah_1001137"/);
    assert.doesNotMatch(card, /<img[^>]+(?:smithsonian|si\.edu)/i);
    assert.equal(html.split('id="cc-coquelle-1963-retail"').length, 2);
  });
  test(`${locale}: existing canonical, alternate and sitemap routes unchanged`, () => {
    for (const file of [pillar, dating]) {
      const html = read(file);
      assert.ok(html.includes(`rel="canonical" href="https://cookandcollect.eu/${file}"`));
      for (const alternate of locales) {
        assert.ok(html.includes(`hreflang="${alternate}" href="https://cookandcollect.eu/${alternate}/${file.split('/').slice(1).join('/')}"`));
      }
      assert.equal(readSitemap.split(`<loc>https://cookandcollect.eu/${file}</loc>`).length, 2);
    }
    assert.doesNotMatch(readSitemap, /cc-le-creuset-model-field-guide/);
  });
}
test('comparison renderer rejects unsupported locales instead of serving wrong-language evidence', () => {
  assert.throws(() => renderModelGuide('nl'), /Unsupported/);
});

for (const locale of locales) {
  test(`${locale}: La Mama model card links to the sold gallery as reference, not stock`, () => {
    const id = 'vintage-le-creuset-la-mama-cocotte-by-enzo-mari-si';
    const source = JSON.parse(read(`items/${id}/info.json`));
    assert.equal(source.sold, true);
    const pillar = read(`${locale}/guides/vintage-le-creuset.html`);
    const card = pillar.match(/<article class="guide-preview-card" data-cc-model="la-mama">[\s\S]+?<\/article>/)[0];
    assert.equal(card.split(`href="../collection/${id}.html"`).length, 2);
    assert.match(card, locale === 'fr' ? /cocotte La Mama vendue \(référence\)/ : /sold La Mama cocotte \(reference\)/);
    const dest = read(`${locale}/collection/${id}.html`);
    assert.match(dest, /data-purchasable="false"/);
    assert.ok(dest.includes(`rel="canonical" href="https://cookandcollect.eu/${locale}/collection/${id}.html"`));
    assert.doesNotMatch(dest, /data-enquiry="purchase"|data-enquiry="offer"/);
  });
}
