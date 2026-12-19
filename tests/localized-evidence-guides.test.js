'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const engine=require('../scripts/pseo/localized-evidence-guides.cjs');
const input=require('../scripts/pseo/localized-guide-photo-evidence.json');
const {stage}=require('../scripts/pseo/archive-release/stage-pages.cjs');
const root=path.resolve(__dirname,'..');
const guide=engine.registered().find(g=>g.locale==='nl');
const domain='https://cookandcollect.eu';
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('standalone localized registry and public archive evidence fail closed in a new family',()=>{
  assert.equal(engine.routes().filter(p=>p.startsWith('/nl/')).length,4);
  assert.throws(()=>engine.registered([guide,guide]),/Duplicate/);
  assert.throws(()=>engine.registered([{...guide,slug:'../x'}]),/Invalid/);
  assert.throws(()=>engine.registered([{...guide,locale:'nl-BE'}]),/Invalid/);
  assert.throws(()=>engine.registered([{...guide,archiveCategory:'not-public'}]),/Invalid/);
  const c=engine.evidence(root,guide);
  assert.deepEqual(c.map(x=>x.views.map(v=>v.side)),[['body'],['body','lid'],['lid','body']]);
  assert.equal(new Set(c.flatMap(x=>x.views.map(v=>v.src))).size,5);
  for(const change of [
    data=>data.D6.recordSha256='0'.repeat(64),data=>data.C164.side='body',
    data=>{data.C164.side='body';data.C165.side='lid'},data=>data.LC335={...data.C164},data=>data.C165.photoSha256='0'.repeat(64),
    data=>data.D6.specimen='../unknown'
  ]) {
    const pins=structuredClone(input);change(pins);
    assert.throws(()=>engine.evidence(root,guide,pins),/localized|Localized/);
  }
  assert.throws(()=>engine.render(root,{...guide,links:[{label:'No',href:'//cookandcollect.eu'}]},read('templates/guides/localized-evidence-guide.html')),/Invalid related guide/);
});
test('Dutch guide is indexed once, preserves ordinary links and does not offer a vintage decoding key',()=>{
  const html=read(guide.route);
  assert.match(html,/<html lang="nl">/);
  assert.ok(html.includes(`<link rel="canonical" href="${domain+guide.route}">`));
  assert.doesNotMatch(html,/rel="alternate"|hreflang|noindex|\{\{\w+\}\}|data-item-id=|€|\/collection\/[^"<]+\.html/);
  assert.match(html,/huidige assortiment: gebruik het niet als omrekentabel/);
  assert.match(html,/geen pannen die hier te koop worden aangeboden/);
  assert.equal(read('sitemap.xml').split(`<loc>${domain+guide.route}</loc>`).length,2);
  assert.doesNotMatch(read('sitemap-archive.xml'),/vintage-le-creuset-braadpan-markeringen/);
  for(const [lang,label] of [['fr','en néerlandais'],['en','in Dutch']]) {
    const idx=read(`${lang}/guides/index.html`);
    assert.ok(idx.includes(`<a href="${guide.route}" lang="nl">`));
    const marker=idx.match(/<p class="guide-index-intro" data-localized-guide-link>[\s\S]+?<\/p>/)[0];
    assert.match(marker,new RegExp(label));
    assert.doesNotMatch(marker,/hreflang|rel="alternate"/);
  }
  for(const {specimen} of engine.evidence(root,guide)) {
    const ref=`/en/archive/${specimen}.html`;
    assert.ok(html.includes(`href="${ref}"`));
    assert.match(read(ref),/archive-not-for-sale/);
  }
});
test('staging admits the registered Dutch guide, rejects a synthetic language twin and noindex',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cc-guides-nl-'));
  const site=path.join(tmp,'source');
  try{
    const put=(route,content)=>{
      const f=path.join(site,route);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,content);
    };
    put('/sitemap.xml',`<urlset><url><loc>${domain+guide.route}</loc></url></urlset>`);
    const markup=read(guide.route);
    put(guide.route,markup);
    assert.equal(stage(site,path.join(tmp,'valid'),{approvedRoutes:[]}),2);
    put(guide.route,markup.replace('</head>','<meta name="robots" content="noindex"></head>'));
    assert.throws(()=>stage(site,path.join(tmp,'noindex'),{approvedRoutes:[]}),/standalone canonical/);
    put(guide.route,markup.replace('<link rel="canonical"','<link rel="alternate" hreflang="nl-be" href="https://cookandcollect.eu/nl-be/x.html"><link rel="canonical"'));
    assert.throws(()=>stage(site,path.join(tmp,'twin'),{approvedRoutes:[]}),/standalone canonical/);
    put(guide.route,markup.replace(/<meta name="cc-localized-guide"[^>]*>/,''));
    assert.throws(()=>stage(site,path.join(tmp,'marker'),{approvedRoutes:[]}),/standalone canonical/);
  }finally{fs.rmSync(tmp,{force:true,recursive:true});}
});

test('Portuguese enamel guide requires three distinct archive objects and correctly paired views',()=>{
  const pt=engine.registered().find(g=>g.locale==='pt');
  const reviewed=engine.evidence(root,pt);
  assert.deepEqual(reviewed.map(c=>c.views.map(v=>v.side)),[['inside-floor'],['inside-with-lid','outside-base'],['rim-overhead','rim-close-up']]);
  assert.equal(new Set(reviewed.map(c=>c.specimen)).size,3);
  assert.throws(()=>engine.evidence(root,{...pt,cases:pt.cases.slice(0,2)}),/three distinct/);
  const mismatch=structuredClone(input);
  mismatch['PT-B3']={...mismatch['PT-N6'],role:'outside-base',alt:'Vista deslocada'};
  assert.throws(()=>engine.evidence(root,pt,mismatch),/same specimen/);
  const repeated=structuredClone(input);
  repeated['PT-LC5']={...repeated['PT-B2'],role:'inside-floor'};
  assert.throws(()=>engine.evidence(root,{...pt,cases:[pt.cases[0],pt.cases[2],pt.cases[2]]},repeated),/three distinct|duplicate|photo mismatch/i);
});
test('Portuguese enamel guide stays a standalone canonical with five archive views and no offer',()=>{
  const pt=engine.registered().find(g=>g.locale==='pt');
  const html=read(pt.route);
  assert.match(html,/<html lang="pt">/);
  assert.ok(html.includes(`<link rel="canonical" href="${domain+pt.route}">`));
  assert.doesNotMatch(html,/noindex|\{\{\w+\}\}|data-item-id=|€|\/collection\/[^"<]+\.html/);
  assert.equal([...html.matchAll(/<img /g)].length,5);
  assert.match(html,/não identifica nem certifica uma peça vintage/);
  assert.equal(read('sitemap.xml').split(`<loc>${domain+pt.route}</loc>`).length,2);
  assert.ok(!read('sitemap-archive.xml').includes(pt.route));
  for(const lang of ['en','fr']) assert.ok(read(`${lang}/guides/index.html`).includes(`href="${pt.route}" lang="pt"`));
  for(const {specimen} of engine.evidence(root,pt)) assert.match(read(`/en/archive/${specimen}.html`),/archive-not-for-sale/);
});

test('Italian copper mark proof binds all three distinct reviewed photographs and rejects bad scope',()=>{
 const it=engine.registered().find(g=>g.workflow==='copper-mark-reading');
 assert.deepEqual(engine.evidence(root,it).map(x=>x.views[0].side),['name-place','name-origin','one-clear-second-faint']);
 assert.throws(()=>engine.evidence(root,{...it,locale:'es'}),/scope/);
 assert.throws(()=>engine.evidence(root,{...it,cases:it.cases.slice(0,2)}),/scope/);
 const copy=structuredClone(input);
 copy.ITCM3.photoSha256='0'.repeat(64);
 assert.throws(()=>engine.evidence(root,it,copy),/photograph changed/);
 copy.ITCM3.assetPath='selection/unreviewed/cover.jpg';
 assert.throws(()=>engine.evidence(root,it,copy),/Invalid copper mark/);
 assert.throws(()=>engine.evidence(root,{...it,cases:it.cases.map(c=>({...c,related:'/en/shop/unreviewed.html'}))}),/evidence link/);
});

test('Italian mark reading is self-canonical with the exact Spanish counterpart, not a commerce listing',()=>{
 const it=engine.registered().find(g=>g.workflow==='copper-mark-reading');
 const html=read(it.route);
 assert.match(html,/<html lang="it">/);
 assert.ok(html.includes(`<link rel="canonical" href="${domain+it.route}">`));
 assert.doesNotMatch(html,/noindex|\{\{\w+\}\}|data-item-id=|€|\/selection\//);
 assert.equal((html.match(/data-copper-mark=/g)||[]).length,3);
 assert.match(html,/non basta a trascrivere la scritta con sicurezza/);
 for(const l of [...it.links.map(x=>x.href),...it.cases.map(x=>x.related)]) {
   assert.ok(html.includes(`href="${l}"`));
   assert.ok(read(l).includes('<link rel="canonical"'));
 }
 for(const lang of ['en','fr']) assert.ok(read(`${lang}/guides/index.html`).includes(`href="${it.route}" lang="it"`));
 assert.equal(read('sitemap.xml').split(`<loc>${domain+it.route}</loc>`).length,2);
 assert.ok(!read('sitemap-archive.xml').includes(it.route));
});

test('Dutch handle guide pins four views and is reachable from current Dutch marking guidance',()=>{
 const handle=engine.registered().find(g=>g.workflow==='pan-handle-inspection');
 assert.deepEqual(engine.evidence(root,handle).map(c=>c.views.map(v=>v.side)),[['side-overview','joint-detail'],['contrasting-grip'],['two-pans']]);
 const html=read(handle.route);
 assert.equal((html.match(/<img /g)||[]).length,4);
 assert.doesNotMatch(html,/rel="alternate"|data-item-id/);
 assert.ok(read(guide.route).includes(handle.route));
 assert.equal(read('sitemap.xml').split('<loc>'+domain+handle.route+'</loc>').length,2);
});

test('Spanish enamel inspection reuses five exact photographs with Spanish alternatives, no offers and one canonical',()=>{
 const es=engine.registered().find(g=>g.locale==='es'&&g.workflow==='enamel-photo-inspection');
 const pt=engine.registered().find(g=>g.locale==='pt'&&g.workflow==='enamel-photo-inspection');
 const projection=g=>engine.evidence(root,g).flatMap(c=>c.views.map(v=>[v.specimen,v.src,v.side]));
 assert.deepEqual(projection(es),projection(pt));
 assert.notDeepEqual(engine.evidence(root,es).flatMap(c=>c.views.map(v=>v.alt)),engine.evidence(root,pt).flatMap(c=>c.views.map(v=>v.alt)));
 const html=read(es.route);
 assert.match(html,/<html lang="es">/);
 assert.ok(html.includes(`<link rel="canonical" href="${domain+es.route}">`));
 assert.match(html,/no están a la venta/);
 assert.match(html,/Mensaje para el vendedor antes de pagar/);
 assert.doesNotMatch(html,/noindex|\{\{\w+\}\}|data-item-id=|€|\/collection\/[^"<]+\.html/);
 assert.equal([...html.matchAll(/<img /g)].length,5);
 assert.equal(read('sitemap.xml').split(`<loc>${domain+es.route}</loc>`).length,2);
 assert.ok(!read('sitemap-archive.xml').includes(es.route));
 for(const lang of ['en','fr']) assert.ok(read(`${lang}/guides/index.html`).includes(`href="${es.route}" lang="es"`));
 for(const {specimen} of engine.evidence(root,es)) assert.match(read(`/en/archive/${specimen}.html`),/archive-not-for-sale/);
 const broken=structuredClone(input);
 broken['ES-ENAMEL-LC5'].recordSha256='0'.repeat(64);
 assert.throws(()=>engine.evidence(root,es,broken),/evidence record changed/);
});

test('Spanish and Italian copper mark counterparts use exactly the same evidence and reciprocal hreflang',()=>{
 const pair=engine.registered().filter(row=>row.workflow==='copper-mark-reading');
 assert.deepEqual(pair.map(row=>row.locale).sort(),['es','it']);
 const es=pair.find(row=>row.locale==='es'), it=pair.find(row=>row.locale==='it');
 assert.deepEqual(engine.evidence(root,es).map(x=>x.views[0].src),engine.evidence(root,it).map(x=>x.views[0].src));
 assert.ok(engine.evidence(root,es).every(x=>!x.views[0].alt.includes('Punzone')));
 assert.throws(()=>engine.registered([it,{...es,cases:es.cases.slice(0,2)}]),/evidence coverage/);
 for(const row of pair){
  const html=read(row.route);
  assert.ok(html.includes(`<link rel="canonical" href="${domain+row.route}">`));
  assert.deepEqual([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m=>m.slice(1)),[['it',domain+it.route],['es',domain+es.route]]);
  assert.doesNotMatch(html,/noindex|data-item-id=|€|\/selection\//);
  assert.equal((html.match(/data-copper-mark=/g)||[]).length,3);
  assert.equal(read('sitemap.xml').split(`<loc>${domain+row.route}</loc>`).length,2);
 }
 for(const lang of ['en','fr']) assert.ok(read(`${lang}/guides/index.html`).includes(`href="${es.route}" lang="es"`));
 assert.match(read(es.route),/no se puede transcribir con seguridad/);
});

test('Italian enamel guide preserves exact archive evidence with localized image labels',()=>{
 const guides=engine.registered();
 const it=guides.find(g=>g.locale==='it'&&g.workflow==='enamel-photo-inspection');
 const es=guides.find(g=>g.locale==='es'&&g.workflow===it.workflow);
 const project=g=>engine.evidence(root,g).flatMap(c=>c.views.map(v=>[v.specimen,v.src,v.side]));
 assert.deepEqual(project(it),project(es));
 const broken=structuredClone(input);
 broken['IT-ENAMEL-LC5'].photoSha256='0'.repeat(64);
 assert.throws(()=>engine.evidence(root,it,broken),/photo|pin/i);
 const html=read(it.route);
 assert.match(html,/<html lang="it">/);
 assert.ok(html.includes(`<link rel="canonical" href="${domain+it.route}">`));
 assert.match(html,/non articoli in vendita/);
 assert.match(html,/Un messaggio da mandare al venditore/);
 assert.match(html,/Base esterna blu della cocotte ovale capovolta/);
 assert.doesNotMatch(html,/noindex|\{\{\w+\}\}|data-item-id=|€|\/collection\/[^"<]+\.html/);
 assert.equal([...html.matchAll(/<img /g)].length,5);
 assert.equal(read('sitemap.xml').split(`<loc>${domain+it.route}</loc>`).length,2);
 assert.ok(!read('sitemap-archive.xml').includes(it.route));
 for(const lang of ['en','fr']) assert.ok(read(`${lang}/guides/index.html`).includes(`href="${it.route}" lang="it"`));
 for(const {specimen} of engine.evidence(root,it)){
  assert.ok(html.includes(`href="/en/archive/${specimen}.html"`));
  assert.match(read(`/en/archive/${specimen}.html`),/archive-not-for-sale/);
 }
 assert.throws(()=>engine.render(root,{...it,modern:{...it.modern,url:'https://example.com/'}},read('templates/guides/localized-evidence-guide.html')),/maker reference/);
});

test('enamel alternates are exact and reciprocal across the five matching photo-inspection owners',()=>{
 const rows=engine.registered().filter(g=>g.workflow==='enamel-photo-inspection');
 const map=Object.fromEntries(rows.map(r=>[r.locale,r.route]));
 assert.deepEqual(Object.keys(map).sort(),['de','es','it','nl','pt']);
 assert.deepEqual(engine.alternatesFor('/de/guides/nonexistent.html'),{});
 for(const r of rows){
  const html=read(r.route);
  assert.deepEqual(engine.alternatesFor(r.route),map);
  assert.equal((html.match(/rel="alternate"/g)||[]).length,5);
  for(const [code,href] of Object.entries(map)) assert.ok(html.includes('hreflang="'+code+'" href="'+domain+href+'"'));
  assert.ok(html.includes('rel="canonical" href="'+domain+r.route+'"'));
  assert.equal((html.match(/<img /g)||[]).length,5);
  assert.equal(read('sitemap.xml').split('<loc>'+domain+r.route+'</loc>').length,2);
  if(['de','nl'].includes(r.locale)){
   const parent=engine.registered().find(g=>g.locale===r.locale&&g.workflow==='pan-handle-inspection');
   assert.ok(read(parent.route).includes('href="'+r.route+'"'));
   for(const l of ['en','fr']) assert.ok(read(l+'/guides/index.html').includes('href="'+r.route+'"'));
  }
 }
});
