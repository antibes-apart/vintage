'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const surfaces=require('../scripts/pseo/archive-release/archive-surface-views.cjs');
const guide=require('../scripts/pseo/cocotte-surface-guide.cjs');
const bundle=require('../scripts/pseo/archive-release/archive-surface-views.json');
const {objects:pins}=require('../archive/public-photo-release.json');
const root=path.resolve(__dirname,'..');
const slugs=bundle.rows.map(r=>r.specimen);
const records=slugs.map(s=>require(`../archive/${s}/info.json`));
const context={records,pins,linked:new Set(),sourceDir:path.join(root,'archive'),outRoot:root,
  themes:[{id:'archive-cocottes',objects:records}]};
const pick=(inputs=context,config=bundle)=>surfaces.pick(inputs,config);
const mutate=fn=>{const b=structuredClone(bundle);fn(b.rows);return b;};
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
test('archive surface selector requires exact media bytes, canonical owner and a useful contrast',()=>{
 assert.equal(pick().length,3);
 assert.deepEqual(pick({...context,linked:new Set(slugs)}),[]);
 assert.deepEqual(pick({...context,records:records.map(r=>({...r,shop_item:'unconfirmed'}))}),[]);
 assert.deepEqual(pick({...context,themes:[{id:'other',objects:records}]}),[]);
 assert.deepEqual(pick(context,mutate(rows=>rows.forEach(r=>{r.inside.colour='cream';}))),[]);
 assert.deepEqual(pick(context,mutate(rows=>rows.forEach(r=>{r.outside.pattern='even-looking';}))),[]);
 assert.deepEqual(pick(context,mutate(rows=>{rows[0].outside.full.sha256='f'.repeat(64);})),[]);
 assert.deepEqual(pick(context,mutate(rows=>{rows[0].recordSha256='f'.repeat(64);})),[]);
 assert.deepEqual(pick(context,mutate(rows=>rows.splice(1))),[]);
});
test('archive surface selector rejects colour trademarks, untyped condition and underproven or cross-specimen data',()=>{
 assert.throws(()=>pick(context,mutate(rows=>{rows[0].outside.colour='official-certified-rare-colour';})),/controlled/);
 assert.throws(()=>pick(context,mutate(rows=>{rows[0].outside.condition='mint';})),/controlled/);
 assert.throws(()=>pick(context,mutate(rows=>{rows[0].inside=rows[0].outside;})),/distinct/);
 assert.throws(()=>pick(context,mutate(rows=>{rows[0].inside=rows[1].inside;})),/same canonical/);
 assert.throws(()=>pick(context,mutate(rows=>{rows[0].outside.full.path='/../../private.webp';})),/same canonical/);
 assert.throws(()=>pick(context,mutate(rows=>rows.push(rows[0]))),/duplicate/);
});
test('archive owner links exact responsive media and localized buyer-photo guidance, not commercial URLs',()=>{
 for(const locale of ['en','fr']){
  const html=surfaces.render(pick(),'archive-cocottes',locale,esc);
  assert.equal((html.match(/data-surface-view="outside"/g)||[]).length,3);
  assert.equal((html.match(/data-surface-view="inside"/g)||[]).length,3);
  assert.doesNotMatch(html,/\/collection\/|https?:|data-cc-stock=|buy now/i);
  assert.match(html,/vintage-cocotte-photo-checklist.html#cc-surface-photo-request/);
  assert.match(guide.render(locale),/id="cc-surface-photo-request"/);
  assert.match(guide.dating(locale),/vintage-cocotte-photo-checklist.html#cc-surface-photo-request/);
  for(const slug of slugs){
   assert.match(surfaces.link(pick(),locale,esc,slug),/#cc-cocotte-photo-colour-finish/);
   assert.ok(fs.existsSync(path.join(root,locale,'archive',slug+'.html')));
  }
  assert.equal(surfaces.link(pick(),locale,esc,'other-specimen'),'');
  assert.equal(surfaces.render(pick(),'other',locale,esc),'');
 }
 assert.equal(guide.render('de'),'');
});
