'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const {pins, select, render} = require('../scripts/pseo/archive-release/set-purchase-check.cjs');
const sourceDir = path.resolve(__dirname, '../archive');
const [slug] = Object.keys(pins);
const record = require(path.join(sourceDir, slug, 'info.json'));

test('set purchase checks require the exact non-commercial canonical record', () => {
  const valid = select(sourceDir, [record], new Set());
  assert.deepEqual([...valid], [slug]);
  assert.equal(select(sourceDir, [{...record, shop_item: 'product'}], new Set()).size, 0);
  assert.equal(select(sourceDir, [record], new Set([slug])).size, 0);
  assert.equal(render(valid, 'some-other-specimen', 'en', String), '');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-set-check-'));
  try {
    fs.mkdirSync(path.join(temp, slug));
    fs.writeFileSync(path.join(temp, slug, 'info.json'), JSON.stringify(record));
    assert.equal(select(temp, [record], new Set()).size, 0);
  } finally { fs.rmSync(temp, {recursive: true, force: true}); }
});

test('both generated canonicals separate count, verified marks and measurements', () => {
  for (const locale of ['en', 'fr']) {
    const html = fs.readFileSync(path.resolve(__dirname, '..', locale, 'archive', slug + '.html'), 'utf8');
    const panel = html.match(/<section[^>]*id="cc-set-purchase-check"[\s\S]*?<!--\/cc-set-purchase-check-->/)?.[0];
    assert.ok(panel, locale);
    assert.equal((panel.match(/<li>/g) ?? []).length, 3);
    assert.match(panel, locale === 'en' ? /five pans.*14, 16, 18 and 20.*no verified fifth reading/ : /cinq casseroles.*14, 16, 18 et 20.*Aucun cinquième numéro/);
    for (const target of ['mainImage', 'cc-archive-recorded-markings']) {
      assert.ok(panel.includes('href="#' + target + '"'));
      assert.ok(html.includes('id="' + target + '"'));
    }
    assert.doesNotMatch(panel, /<img|https?:|offer/i);
  }
});
