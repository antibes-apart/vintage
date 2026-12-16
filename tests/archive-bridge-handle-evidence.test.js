'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pins = require('../scripts/pseo/archive-bridge-handle-evidence.json');
const {render,resolve} = require('../scripts/pseo/archive-bridge-handle-evidence.cjs');
const root = require('node:path').resolve(__dirname, '..');

test('only both complete checked archive references qualify for the bridge-handle comparison', () => {
  assert.equal(resolve(root).length, 2);
  assert.equal(render(root,'zz'), '');
  for (const change of [
    p=>p.reverse(), p=>p.pop(), p=>p.push(p[0]), p=>p[1]=p[0], p=>p[0].record_sha256='0'.repeat(64),
    p=>p[1].views[1].public_url=p[0].views[0].public_url,
    p=>p[1].views[1].index=3, p=>p[1].views[1].sha256='0'.repeat(64),
    p=>p[0].specimen='../../elsewhere'
  ]) {
    const cp=structuredClone(pins); change(cp);
    assert.deepEqual(resolve(root,cp), []);
    assert.equal(render(root,'fr',cp), '');
  }
});

for (const lang of ['en','fr']) {
  test(`${lang}: both specimen links and all four pinned views appear without replacing the existing comparison`, () => {
    const read=p=>fs.readFileSync(require('node:path').join(root,p),'utf8');
    const page=read(`${lang}/guides/european-enamelled-cast-iron-makers.html`);
    const markup=render(root,lang);
    assert.equal(page.split(markup).length,2);
    assert.match(page,/id="cc-maker-attribution"/);
    assert.match(markup,/loading="lazy"/);
    assert.match(markup,/aria-labelledby="cc-bridge-handle-title"/);
    for(const row of pins) {
      assert.ok(markup.includes(`href="../archive/${row.specimen}.html"`));
      const specimen=read(`${lang}/archive/${row.specimen}.html`);
      assert.match(specimen,/class="archive-not-for-sale"/);
      assert.ok(specimen.includes(`rel="canonical" href="https://cookandcollect.eu/${lang}/archive/${row.specimen}.html"`));
      for(const view of row.views) assert.ok(markup.includes(`src="${view.public_url}"`));
    }
    assert.equal([...markup.matchAll(/<img /g)].length,4);
    assert.doesNotMatch(markup,/in stock|ajouter au panier|[€$]\s?\d/i);
  });
}
