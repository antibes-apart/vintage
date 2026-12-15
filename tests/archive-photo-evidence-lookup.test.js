'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {selectPhotoEvidence, resolveFeature, renderPhotoEvidence, rows, owner} =
  require('../scripts/pseo/archive-release/photo-evidence-lookup.cjs');

const sourceDir = path.resolve('archive');
const outRoot = path.resolve('.');
const linked = new Map();
const {objects:pins} = require('../archive/public-photo-release.json');
const read = p => fs.readFileSync(p,'utf8');
const records = [...new Set(rows.map(r => r.specimen))].map(id => JSON.parse(read(path.join(sourceDir,id,'info.json'))));
const owners = [{id:owner, objects:records}];
const args = {specs:rows, records, owners, pins, linked, sourceDir, outRoot};

test('six actual pinned thumbnail views resolve deterministically to five public specimens', () => {
  const clean = selectPhotoEvidence(args);
  assert.equal(clean.length,6);
  assert.equal(new Set(clean.map(r => r.specimen)).size,5);
  assert.deepEqual(selectPhotoEvidence({...args,specs:rows.concat(rows)}),clean);
  for (const row of clean) {
    assert.equal(typeof row.alt.fr,'string');
    assert.equal(typeof row.alt.en,'string');
  }
});
test('recessed lid returns alternatives, one example remains merely illustrative, and missing evidence remains unknown', () => {
  const clean = selectPhotoEvidence(args);
  const two = resolveFeature(clean,'lid','recessed');
  assert.equal(two.state,'ambiguous');
  assert.equal(two.examples.length,2);
  assert.equal(resolveFeature(two.examples.slice(1),'lid','recessed').state,'example');
  assert.deepEqual(resolveFeature([],'lid','recessed'),{state:'no-source',examples:[]});
  assert.deepEqual(resolveFeature(clean,'marks','factory-stamp'),{state:'no-source',examples:[]});
});
test('owner loss, unapproved or gallery-only material, shop link, stale pins or missing source fail closed', () => {
  const options = { ...args, specs:rows.slice(0,1) };
  const id = options.specs[0].specimen;
  assert.equal(selectPhotoEvidence({...options,owners:[]}).length,0);
  assert.equal(selectPhotoEvidence({...options,pins:{}}).length,0);
  assert.equal(selectPhotoEvidence({...options,pins:{...pins,[id]:{...pins[id],gallery_owner:owner}}}).length,0);
  assert.equal(selectPhotoEvidence({...options,linked:new Map([[id,{}]])}).length,0);
  assert.equal(selectPhotoEvidence({...options,specs:[{...rows[0],recordSha256:'0'.repeat(64)}]}).length,0);
  assert.equal(selectPhotoEvidence({...options,specs:[{...rows[0],asset:{...rows[0].asset,sha256:'f'.repeat(64)}}]}).length,0);
  assert.equal(selectPhotoEvidence({...options,sourceDir:path.join(sourceDir,'not-present')}).length,0);
  assert.equal(selectPhotoEvidence({...options,outRoot:path.join(outRoot,'not-present')}).length,0);
});
test('wrong owner or no reviewed photos renders nothing, partial loss makes no ambiguity claim', () => {
  assert.equal(renderPhotoEvidence('archive-baking',selectPhotoEvidence(args),'en',s=>s),'');
  assert.equal(renderPhotoEvidence(owner,[],'en',s=>s),'');
  const data = selectPhotoEvidence({...args,specs:rows.filter((_,i)=>i!==3)});
  const html = renderPhotoEvidence(owner,data,'en',s=>s);
  assert.doesNotMatch(html,/data-cc-evidence-state="ambiguous"/);
  assert.match(html,/data-cc-photo-no-source/);
});
for (const locale of ['en','fr']) {
  test(`${locale}: built canonical Cocottes archive has three exact lookup groups and all evidence routes`, () => {
    const file = `${locale}/archive/reference-archive-cocottes.html`;
    const html = read(file);
    const panel = html.match(/<section class="archive-section cc-compare" id="cc-cocotte-photo-lookup"[\s\S]+?<\/section>/)[0];
    assert.equal(html.split('href="#cc-cocotte-photo-lookup"').length,2);
    assert.deepEqual([...panel.matchAll(/data-cc-photo-view="([^"]+)"/g)].map(([,s])=>s),['handles','lid','marks']);
    assert.equal((panel.match(/<img /g)||[]).length,6);
    assert.equal((panel.match(/data-cc-evidence-state="ambiguous"/g)||[]).length,1);
    assert.match(panel,locale==='en'?/Base photographed, no mark verified/:/Fond photographié, sans marquage vérifié/);
    assert.match(panel,/data-cc-photo-no-source/);
    assert.doesNotMatch(panel,/https?:|enquir|add to cart|€/i);
    for (const r of rows) {
      assert.ok(panel.includes(`href="${r.specimen}.html"`));
      assert.ok(read(`${locale}/archive/${r.specimen}.html`).includes(`rel="canonical" href="https://cookandcollect.eu/${locale}/archive/${r.specimen}.html"`));
    }
    assert.ok(html.includes(`rel="canonical" href="https://cookandcollect.eu/${file}"`));
    const other=locale==='en'?'fr':'en';
    assert.ok(html.includes(`hreflang="${other}" href="https://cookandcollect.eu/${other}/archive/reference-archive-cocottes.html"`));
    assert.equal(read('sitemap-archive.xml').split(`<loc>https://cookandcollect.eu/${file}</loc>`).length,2);
    assert.ok(!read('sitemap-archive.xml').includes('cc-cocotte-photo-lookup'));
  });
}
