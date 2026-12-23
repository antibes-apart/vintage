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
        assert.equal(href, 'https://digitize.gp.lib.mi.us/history/newspapers/grossePointeNews/year_ranges/1960s/1963/pdf/1963-03-14.pdf#page=17');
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
