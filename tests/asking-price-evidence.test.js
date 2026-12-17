'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync, existsSync} = require('node:fs');
const {cocottes, render} = require('../scripts/pseo/asking-price-evidence.cjs');

for (const lang of ['en','fr']) test(lang + ' asking-price block stays conditional, localized and archive-only', () => {
  const block = render(process.cwd(), lang);
  const html = readFileSync(lang + '/guides/vintage-cocotte-photo-checklist.html', 'utf8');
  assert.ok(html.includes(block));
  assert.equal((block.match(/<li>/g)||[]).length, 3);
  assert.match(block, lang === 'en' ? /listing price is not proof/ : /prix affiché ne prouve pas/);
  assert.doesNotMatch(block, /[€$£]|schema\.org|\/collection\/|\/shop\//);
  for (const [slug] of cocottes.refs) {
    assert.ok(block.includes('href="../archive/' + slug + '.html"'));
    const record = readFileSync(lang + '/archive/' + slug + '.html', 'utf8');
    assert.match(record, /class="archive-not-for-sale"/);
    assert.ok(existsSync('img/archive-specimens/' + slug + '/view-1-small.webp'));
  }
  assert.ok(html.includes('id="cc-cocotte-knob-check"') && html.includes('id="photo-interior"'));
});

test('missing evidence, changed record or bytes, or duplicate source suppresses the complete price block', () => {
  assert.equal(render('/missing-checkout', 'en'), '');
  for (const i of [1,2]) {
    const changed = cocottes.refs[0].map((s, j) => i === j ? '0'.repeat(64) : s);
    assert.equal(render(process.cwd(), 'en', {...cocottes,refs:[changed,cocottes.refs[1]]}), '');
  }
  assert.equal(render(process.cwd(), 'en', {...cocottes,refs:[cocottes.refs[0],cocottes.refs[0]]}), '');
  assert.equal(render(process.cwd(), 'es'), '');
});
