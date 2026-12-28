'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {targets,contextFor,updateSoldReferenceContext}=require('../scripts/pseo/archive-release/sold-reference-context.cjs');
const locales=['en','fr'];
const base='https://cookandcollect.eu';
const root=path.resolve(__dirname,'..');
const ids=Object.keys(targets);
const readBuilt=rel=>fs.readFileSync(path.join(root,rel.slice(1)),'utf8');
const itemPath=(locale,id)=>'/' + locale + '/collection/' + id + '.html';
const ownerPath=(locale,id)=>'/' + locale + '/archive/reference-' + targets[id].owner + '.html';
const shell=(rel,body,peer)=>'<html lang="' + rel.split('/')[1] + '"><head><link rel="canonical" href="' + base + rel + '">' +
  (peer||'') + '</head>' + body + '</html>';
const product=(id)=>({id,sold:true,category:targets[id].category});
const theme=id=>({id:targets[id].owner,category:targets[id].category,landing:{route:'reference-'+targets[id].owner+'.html'},objects:[{}, {}, {}]});
const parent=(locale,id)=>shell(ownerPath(locale,id),'<body data-page="archive-hub"></body>',
  locales.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+base+ownerPath(l,id)+'">').join(''));
const child=(locale,id)=>shell(itemPath(locale,id),'<body data-item-id="'+id+'" data-item-status="sold" data-purchasable="false"><script type="application/ld+json">{"availability":"https://schema.org/SoldOut"}</script><p class="sold-note">Sold</p></body>');

test('only exact sold regular references with a qualified reciprocal archive owner receive a link',()=>{
 for (const id of ids) {
   const row=product(id),group=theme(id),read=rel=>parent(rel.split('/')[1],id);
   assert.equal(contextFor(row,[group],read).href,'../archive/'+group.landing.route);
   for(const [item,groups,get] of [
     [{...row,sold:false},[group],read],[{...row,curated:true},[group],read],
     [{...row,hidden:true},[group],read],[{...row,category:'Other'},[group],read],
     [row,[],read],[row,[{...group,objects:[{}]}],read],
     [row,[group],rel=>rel.startsWith('/en/')?read(rel):null],
     [row,[group],rel=>read(rel).replace('hreflang="fr"','hreflang="de"')],
     [row,[group],rel=>read(rel).replace('data-page="archive-hub"','data-page="collection-item"')]
   ]) assert.equal(contextFor(item,groups,get),null);
 }
});

test('both locales are inserted together; repeat builds, revoked scope and broken targets fail closed',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cc-sold-ref-'));t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const write=(rel,h)=>{const file=path.join(tmp,rel.slice(1));fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,h)};
 const read=rel=>fs.readFileSync(path.join(tmp,rel.slice(1)),'utf8');
 const rows=ids.map(product),groups=ids.map(theme);
 for(const id of ids)for(const locale of locales){write(itemPath(locale,id),child(locale,id));write(ownerPath(locale,id),parent(locale,id))}
 const links=()=>ids.flatMap(id=>locales.map(locale=>read(itemPath(locale,id))));
 const check=()=>{for(const h of links())assert.equal(h.split('data-cc-sold-reference').length,2)};
 updateSoldReferenceContext(tmp,{items:rows},groups);check();const once=links();
 updateSoldReferenceContext(tmp,{items:rows},groups);assert.deepEqual(links(),once);
 updateSoldReferenceContext(tmp,{items:rows},[]);assert.ok(links().every(h=>!h.includes('data-cc-sold-reference')));
 updateSoldReferenceContext(tmp,{items:[...rows,rows[0]]},groups);for(const l of locales) assert.equal(read(itemPath(l,ids[0])),child(l,ids[0]));
 updateSoldReferenceContext(tmp,{items:rows},groups);check();
 write(itemPath('fr',ids[0]),child('fr',ids[0]).replace('data-purchasable="false"','data-purchasable="true"'));
 updateSoldReferenceContext(tmp,{items:rows},groups);
 for(const l of locales)assert.ok(!read(itemPath(l,ids[0])).includes('data-cc-sold-reference'));
});

test('built references retain self canonicals, sold status, safe related cards and actual archive destinations',()=>{
 const manifest=JSON.parse(readBuilt('/manifest.json'));
 for(const id of ids) {
   const item=manifest.items.find(x=>x.id===id);
   assert.equal(item.sold,true); assert.ok(!item.curated);
   for(const locale of locales) {
     const rel=itemPath(locale,id),h=readBuilt(rel),target=ownerPath(locale,id),owner=readBuilt(target);
     assert.ok(h.includes('rel="canonical" href="'+base+rel+'"'));
     assert.ok(h.includes('"availability":"https://schema.org/SoldOut"'));
     assert.ok(h.includes('data-purchasable="false"'));
     assert.doesNotMatch(h,/data-enquiry="(?:purchase|offer)"/);
     assert.equal(h.split('data-cc-sold-reference').length,2);
     assert.ok(h.includes('href="../archive/'+target.split('/').pop()+'"'));
     assert.ok(owner.includes('rel="canonical" href="'+base+target+'"'));
     const related=h.match(/<section class="related-items"[\s\S]*?<\/section>/)?.[0]||'';
     for(const [,sku] of related.matchAll(/class="item-card" data-item-id="([^"]+)"/g)) {
       const other=manifest.items.find(x=>x.id===sku);
       assert.ok(other&&!other.sold&&!other.curated&&other.directSale!==false,'related item must be regular and eligible');
     }
   }
 }
});

test('legacy fallback is same-language and no redirect map changes are required',()=>{
 const map=JSON.parse(readBuilt('/legacy-redirects.json'));
 // The map contract's presence is covered by seo.test.js; here assert
 // same-language static fallback destinations without claiming Worker execution.
 assert.ok(map);
 for(const prefix of ['', '/en','/fr']){
   const html=readBuilt(prefix+'/item.html');
   assert.match(html,/<noscript><style>\.legacy-loading\{display:none\}<\/style><\/noscript>/);
   assert.match(html,/<noscript>\s*<p>[^<]+<\/p>\s*<p><a href="sold\.html">/);
   assert.ok(fs.existsSync(path.join(root,(prefix+'/sold.html').slice(1))));
   assert.ok(fs.existsSync(path.join(root,(prefix+'/index.html').slice(1))));
 }
});
