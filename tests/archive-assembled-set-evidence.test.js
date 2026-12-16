'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {select, render, backLinks} = require('../scripts/pseo/archive-release/assembled-set-evidence.cjs');
const {profiles} = require('../scripts/pseo/archive-release/assembled-set-evidence.json');
const {objects: pins} = require('../archive/public-photo-release.json');
const root = path.join(__dirname, '..');
const sourceDir = path.join(root, 'archive');
const records = profiles[0].specimens.map(row => require(path.join(sourceDir, row.specimen, 'info.json')));
const input = {records, pins, linked: new Map(), sourceDir, outRoot: root};

test('set profiles and backlink selection require every photographed archive-only record', () => {
  const selected = select(input);
  assert.equal(selected.length, 1);
  assert.equal(selected[0].cards.length, 3);
  assert.match(backLinks(selected, records[0].slug, 'fr', String), /href="\.\/#cc-serving-sets"/);
  assert.equal(backLinks(selected, 'unrelated-record', 'en', String), '');
  const cloned = () => structuredClone(profiles);
  const stale = cloned();
  stale[0].specimens[0].asset.sha256 = 'f'.repeat(64);
  const repeated = cloned();
  repeated[0].specimens[1].specimen = repeated[0].specimens[0].specimen;
  assert.deepEqual(select(input, stale), []);
  assert.deepEqual(select(input, repeated), []);
  assert.deepEqual(select({...input, records: records.slice(1)}), []);
  assert.deepEqual(select({...input, linked: new Map([[records[0].slug, 'some-shop-destination']])}), []);
  assert.equal(render([], 'en', String), '');
  assert.equal(backLinks([], records[0].slug, 'fr', String), '');
});
for (const locale of ['en', 'fr']) {
  test(`${locale}: exact set evidence plus reciprocal specimen links on existing owners`, () => {
    const read = file => fs.readFileSync(path.join(root, locale, 'archive', file), 'utf8');
    const page = read('index.html');
    assert.match(page, /id="cc-decorated-ware"/);
    const fragments = page.match(/<section[^>]*id="cc-serving-sets"[\s\S]*?<!--\/cc-assembled-set-evidence-->/g);
    assert.equal(fragments.length, 1);
    assert.equal((fragments[0].match(/<article>/g)||[]).length, 3);
    for (const row of profiles[0].specimens) {
      assert.ok(fragments[0].includes(`href="${row.specimen}.html"`));
      assert.ok(fragments[0].includes(`src="${row.asset.path}"`));
      const specimen = read(row.specimen + '.html');
      assert.ok(specimen.includes(`href="./#cc-serving-sets"`));
      assert.ok(specimen.includes(`rel="canonical" href="https://cookandcollect.eu/${locale}/archive/${row.specimen}.html"`));
    }
  });
}
