'use strict';
const fs=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {renderKettleLidEvidence}=require('../scripts/pseo/kettle-lid-evidence.cjs');
const read=f=>fs.readFileSync(f,'utf8');
test('kettle evidence fails closed when pins or locale are unavailable',()=>{
  assert.equal(renderKettleLidEvidence('/not-a-catalogue','en'),'');
  assert.equal(renderKettleLidEvidence('.','nl'),'');
});
for(const lang of ['en','fr']) test(lang+' copper owner renders both pinned photo cases with unchanged canonical and no new sitemap URL',()=>{
  const route=lang+'/guides/vintage-french-copper-cookware.html';
  const page=read(route);
  const section=page.match(/<section class="guide-section" id="cc-kettle-lid-evidence"[\s\S]+?<\/section>/)[0];
  assert.equal(page.split('id="cc-kettle-lid-evidence"').length,2);
  assert.match(section,lang==='en'?/does not show how the lid comes off/:/ne montre pas le geste/);
  const photos=[...section.matchAll(/<img src="([^"]+)"/g)];
  const links=[...section.matchAll(/href="\.\.\/archive\/([^"]+)"/g)];
  assert.equal(photos.length,2);
  assert.equal(links.length,2);
  for(const [,name] of photos) assert.ok(fs.existsSync(name.slice(1)));
  for(const [,link] of links) assert.ok(read(lang+'/archive/'+link).includes('rel="canonical"'));
  assert.ok(page.includes('rel="canonical" href="https://cookandcollect.eu/'+route+'"'));
  assert.ok(!read('sitemap.xml').includes('#cc-kettle-lid-evidence'));
  assert.doesNotMatch(section,/\d+\s*(mm|cm)\b|\bin stock\b|€/i);
});
