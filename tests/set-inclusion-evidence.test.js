'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const view=require('../scripts/pseo/archive-release/set-inclusion-evidence.cjs');
const bundle=require('../scripts/pseo/archive-release/set-inclusion-evidence.json');
const {objects:pins}=require('../archive/public-photo-release.json');
const root=path.resolve(__dirname,'..');
const slugs=bundle.shelves.flatMap(p=>p.cards.map(c=>c.specimen));
const records=slugs.map(s=>require(`../archive/${s}/info.json`));
const context={records,pins,linked:new Set(),sourceDir:path.join(root,'archive'),outRoot:root,
  themes:[{id:'vintage-grill-plates-and-pans',objects:records.filter(o=>o.category==='Grill Pans')}]};
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const get=(ctx=context,def=bundle)=>view.pick(ctx,def);
const change=fn=>{const b=structuredClone(bundle);fn(b.shelves);return b;};
test('set inclusion is pinned to exact archive-only records and a complete reviewed profile',()=>{
 const all=get();
 assert.equal(all.size,3);
 assert.equal([...all.values()].flatMap(p=>p.rows).length,10);
 assert.equal([...all.values()].flatMap(p=>p.rows.flatMap(r=>r.photos)).length,17);
 assert.deepEqual([...get({...context,themes:[]}).keys()],['coffee-tea','fondue']);
 const fondue=all.get('fondue');
 assert.equal(fondue.rows.length,5);
 assert.equal(fondue.rows.flatMap(r=>r.photos).length,11);
 assert.deepEqual(fondue.rows.filter(r=>r.specimen.startsWith('blue-fondue-pot-and-ribbed')).flatMap(r=>r.photos.map(p=>p.feature)),['ribbed-plate-and-pot','two-support-positions']);
 assert.equal(get(context,change(g=>{g.find(p=>p.id==='fondue').cards.at(-1).observations[0].full.sha256='f'.repeat(64);})).has('fondue'),false);
 for(const ctx of [{...context,linked:new Set(bundle.shelves[0].cards.map(r=>r.specimen))},
   {...context,records:records.map(r=>({...r,shop_item:'unconfirmed'}))}])assert.equal(get(ctx).has('coffee-tea'),false);
 assert.equal(get(context,change(g=>{g[0].cards[0].recordSha256='f'.repeat(64);})).has('coffee-tea'),false);
 assert.equal(get(context,change(g=>{g[0].cards[0].observations[0].full.sha256='f'.repeat(64);})).has('coffee-tea'),false);
});
test('set inclusion rejects double-counting, fabricated completeness and cross-owner evidence',()=>{
 assert.throws(()=>get(context,change(g=>{g[0].cards[0].observations[0].relation='all-original';})),/Invalid observed/);
 assert.throws(()=>get(context,change(g=>{g[0].cards[0].originalSet=true;})),/Invalid or duplicate/);
 assert.throws(()=>get(context,change(g=>{g[0].cards[0].observations[0]=g[0].cards[1].observations[0];})),/cross-owner/);
 assert.throws(()=>get(context,change(g=>{g[0].cards.push(g[0].cards[0]);})),/duplicate set owner/);
 assert.throws(()=>get(context,change(g=>{g[0].cards[0].observations[0].full.path='/../../private.webp';})),/cross-owner/);
 assert.throws(()=>get(context,change(g=>{g[0].id='unowned-set';})),/Invalid set evidence owner/);
});
test('all sections link to existing bilingual owners, not commercial product or fuel directions',()=>{
 for(const lang of ['en','fr']){
  const rootHtml=view.render(get(),null,lang,esc), categoryHtml=view.render(get(),'vintage-grill-plates-and-pans',lang,esc);
  assert.match(rootHtml,/id="cc-set-inclusion"/);
  assert.match(rootHtml,/id="cc-set-include-coffee-tea"/);
  assert.match(rootHtml,/id="cc-set-include-fondue"/);
  assert.match(categoryHtml,/id="cc-set-include-accessories"/);
  assert.doesNotMatch(rootHtml+categoryHtml,/\/collection\/|buy now|stock disponible|gel fuel/i);
  assert.equal((rootHtml.match(/<figure /g)||[]).length+(categoryHtml.match(/<figure /g)||[]).length,17);
  for(const s of slugs){
   assert.match(view.back(get(),s,lang,esc),/#cc-set-include-/);
   assert.ok(fs.existsSync(path.join(root,lang,'archive',s+'.html')));
  }
  assert.equal(view.back(get(),'unknown',lang,esc),'');
 }
});

test('Nomar links out only as a reference and the four detail links require their exact views',()=>{
 const slug='nomar-cast-iron-fondue-set-with-floral-motif-c719f0';
 const ctx={...context,records:[...records,require('../archive/'+slug+'/info.json')]};
 const all=get(ctx);
 for(const lang of ['en','fr']){
  const html=view.render(all,null,lang,esc);
  assert.match(view.back(all,slug,lang,esc),/#cc-set-include-fondue/);
  assert.ok(!html.includes(slug));
  for(const part of ['stand','ring','dark','floral']){
   assert.equal(html.split('href="#cc-fondue-detail-'+part+'"').length,2);
   assert.equal(html.split('id="cc-fondue-detail-'+part+'"').length,2);
  }
  assert.equal(view.back(get({...ctx,linked:new Set([slug])}),slug,lang,esc),'');
  assert.equal(view.back(get(),slug,lang,esc),'');
 }
 const altered=get(ctx,change(groups=>{
  const card=groups.find(g=>g.id==='fondue').cards[0];
  card.observations=card.observations.filter(o=>o.feature!=='separate-forks');
 }));
 assert.ok(altered.has('fondue'));
 assert.doesNotMatch(view.render(altered,null,'en',esc),/cc-fondue-detail/);
 assert.equal(view.back(altered,slug,'en',esc),'');
});
