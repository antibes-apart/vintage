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
  assert.doesNotMatch(html.replace(surfaces.enamelSource,''),/\/collection\/|https?:|data-cc-stock=|buy now/i);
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

test('enamel-process context is bound to the exact three-view Nomar-marked reference and contrasting photo pair',()=>{
 const full='/img/archive-specimens/'+slugs[0]+'/view-4.webp';
 const small=full.replace('.webp','-small.webp');
 for(const locale of ['en','fr']){
  const html=surfaces.render(pick(),'archive-cocottes',locale,esc);
  assert.equal((html.match(/id="cc-enamel-process-context"/g)||[]).length,1);
  assert.ok(html.includes('href="'+surfaces.enamelSource+'"'));
  assert.ok(html.includes('href="'+full+'"'));
  assert.ok(html.includes('src="'+small+'"'));
  assert.match(html,/nomar/);
  assert.match(html,locale==='en'?/do not infer a 1990s manufacture date/:/n’en déduisez ni une fabrication dans les années 1990/);
  for(const slug of slugs.slice(0,2))assert.match(surfaces.link(pick(),locale,esc,slug),/#cc-enamel-process-context/);
  assert.doesNotMatch(surfaces.link(pick(),locale,esc,slugs[2]),/#cc-enamel-process-context/);
  assert.doesNotMatch(surfaces.link(pick(),locale,esc),/#cc-enamel-process-context/);
  const stale=structuredClone(pins);
  stale[slugs[0]].assets.find(a=>a.path===full).sha256='f'.repeat(64);
  const selected=pick({...context,pins:stale});
  assert.equal(selected.length,3);
  assert.doesNotMatch(surfaces.render(selected,'archive-cocottes',locale,esc),/cc-enamel-process-context|FR2718754A1|data-enamel-base/);
  assert.doesNotMatch(surfaces.link(selected,locale,esc,slugs[0]),/#cc-enamel-process-context/);
  const withoutContrast=pick(context,mutate(rows=>rows.splice(1,1)));
  assert.equal(withoutContrast.length,2);
  assert.doesNotMatch(surfaces.render(withoutContrast,'archive-cocottes',locale,esc),/cc-enamel-process-context/);
 }
});
