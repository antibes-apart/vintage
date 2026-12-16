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
  assert.equal(engine.routes().filter(p=>p.startsWith('/nl/')).length,1);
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
