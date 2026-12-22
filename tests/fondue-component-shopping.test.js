'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto');
const shop=require('../scripts/pseo/archive-release/fondue-component-shopping.cjs');
const guide=require('../scripts/pseo/archive-release/related-archive-navigation.cjs');
const configured=require('../scripts/pseo/archive-release/fondue-component-shopping.json');
const manifest=require('../manifest.json');
const hash=b=>createHash('sha256').update(b).digest('hex');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const base='https://cookandcollect.eu/';
const card=item=>'<a href="../collection/'+esc(item.id)+'.html">'+esc(item.title)+'</a>';
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'cc-fondue-choices-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const write=(route,data)=>{
  const f=path.join(root,route);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);
 };
 const read=route=>fs.readFileSync(path.join(root,route),'utf8');
 const shell=(route,body)=>'<html><head><link rel="canonical" href="'+base+route+'"></head>'+body+'</html>';
 const make=(id,kind)=>{
  const category=kind==='set'?'Fondues':'Saucepans & Casseroles',cover='items/'+id+'/cover.jpg';
  const item={id,category,title:'Test '+kind,description:'Test documentary text',fr:{title:'Test FR',description:'Texte documentaire'},cover,images:[cover],sold:false,directSale:true};
  const image=Buffer.from([255,216,255,1,2,3,255,217]);write(cover,image);
  for(const l of ['en','fr']){
   const route=l+'/collection/'+id+'.html';
   write(route,shell(route,'<body data-item-id="'+id+'" data-purchasable="true">\n        <div class="shipping-note">Shipping</div></body>'));
  }
  return {item,proof:{id,category,kind,photo:{path:cover,sha256:hash(image)},copySha256:hash(JSON.stringify([item.title,item.description,item.fr.title,item.fr.description])),evidence:{en:'Only documented pieces',fr:'Pièces documentées'},returnLink:true}};
 };
 const rows=[make('example-set','set'),make('example-vessel','vessel')];
 return {root,write,read,shell,rows,bundle:{version:1,products:rows.map(r=>r.proof)},catalog:{items:rows.map(r=>r.item),selection:[]}};
}
const ids=groups=>Object.fromEntries(['set','vessel'].map(k=>[k,groups[k].map(r=>r.item.id)]));
test('exact separately typed catalogue evidence is stock-gated, not price- or colour-derived',t=>{
 const {root,write,bundle,catalog}=fixture(t);
 const prepare=(c=catalog,b=bundle)=>shop.prepare({root,catalog:c,bundle:b});
 assert.deepEqual(ids(prepare()),{set:['example-set'],vessel:['example-vessel']});
 for(const change of [{sold:true},{directSale:false},{curated:true},{status:'Sold'},{hidden:true},{description:'changed text'},{category:'Cocottes'},{cover:'other.jpg'}]){
  assert.deepEqual(ids(prepare({...catalog,items:[{...catalog.items[0],...change},catalog.items[1]]})),{set:[],vessel:['example-vessel']});
 }
 assert.deepEqual(ids(prepare({...catalog,selection:[{id:'example-set'}]})),{set:[],vessel:['example-vessel']});
 assert.deepEqual(ids(prepare({...catalog,items:[...catalog.items,catalog.items[0]]})),{set:[],vessel:['example-vessel']});
 write(bundle.products[0].photo.path,Buffer.from('modified evidence'));
 assert.deepEqual(ids(prepare()),{set:[],vessel:['example-vessel']});
 const bad=structuredClone(bundle);bad.products[0].kind='vessel';
 assert.throws(()=>prepare(catalog,bad),/Invalid or duplicate fondue product proof/);
});
test('bilingual return links require exact currently generated archive and product owners and clear on loss',t=>{
 const {root,write,read,shell,bundle,catalog}=fixture(t);
 const groups=shop.prepare({root,catalog,bundle});
 const expected='href="../archive/#cc-set-include-fondue"';
 for(const l of ['en','fr']){
  const html=shop.render(groups,l,esc,card);
  assert.match(html,/data-fondue-shop-kind="set"/);
  assert.match(html,/data-fondue-shop-kind="vessel"/);
  assert.match(html,/example-set\.html/);
  assert.match(html,/example-vessel\.html/);
  write(l+'/archive/index.html',shell(l+'/archive/',html));
 }
 shop.updateLinks(root,groups,esc,bundle);
 const first=['en','fr'].flatMap(l=>catalog.items.map(i=>read(l+'/collection/'+i.id+'.html')));
 assert.ok(first.every(x=>x.split(expected).length===2));
 shop.updateLinks(root,groups,esc,bundle);
 assert.deepEqual(['en','fr'].flatMap(l=>catalog.items.map(i=>read(l+'/collection/'+i.id+'.html'))),first);
 write('fr/archive/index.html',shell('fr/archive/','<p>Evidence unavailable</p>'));
 shop.updateLinks(root,groups,esc,bundle);
 assert.ok(['en','fr'].flatMap(l=>catalog.items.map(i=>read(l+'/collection/'+i.id+'.html'))).every(x=>!x.includes(expected)));
 for(const l of ['en','fr']) assert.equal(shop.render({set:[],vessel:[]},l,esc,card),'');
});
test('all unchanged reviewed regular offers independently eligible for purchase survive the full generated catalogue',()=>{
 const {archiveAlternatives}=require('../scripts/pseo/archive-release/commerce.cjs');
 const groups=shop.prepare({root:process.cwd(),catalog:manifest});
 // Expected offers come from ordinary stock/category eligibility, not from the very
 // proof gate under test. A sold/hidden/Curated/missing item must still disappear.
 for(const kind of ['set','vessel']){
  const proofs=configured.products.filter(p=>p.kind===kind);
  const proofIds=new Set(proofs.map(p=>p.id));
  const category=proofs[0].category;
  const eligible=archiveAlternatives({category,brand:'other'},manifest,()=>false,12,r=>proofIds.has(r.id));
  for(const item of eligible){
   const proof=proofs.find(p=>p.id===item.id);
   assert.equal(hash(JSON.stringify([item.title,item.description,item.fr.title,item.fr.description])),proof.copySha256,'Reviewed copy drift: '+item.id);
   assert.equal(hash(fs.readFileSync(proof.photo.path)),proof.photo.sha256,'Reviewed cover drift: '+item.id);
  }
  assert.deepEqual(groups[kind].map(r=>r.item.id).sort(),eligible.map(r=>r.id).sort());
 }
});
test('real built pages keep the two shop intents separate from the archive comparison',()=>{
 const groups=shop.prepare({root:process.cwd(),catalog:manifest});
 const expected=new Map(configured.products.map(x=>[x.id,x]));
 for(const [kind,rows] of Object.entries(groups))for(const {item,proof} of rows){
  assert.equal(item.sold,false);assert.equal(item.directSale,true);assert.ok(!item.curated);
  assert.equal(expected.get(item.id).kind,kind);assert.equal(proof.id,item.id);
 }
 for(const l of ['en','fr']){
  const hub=fs.readFileSync(l+'/archive/index.html','utf8');
  const section=hub.split('id="cc-set-include-fondue"')[1].split('</section>')[0];
  assert.equal((section.match(/<figure /g)||[]).length,11);
  assert.doesNotMatch(section,/href="\.\.\/collection\//);
  const marker='id="cc-fondue-shop-choices"';
  const any=groups.set.length+groups.vessel.length>0;
  assert.equal(hub.includes(marker),any);
  if(any){
   const block=hub.split(marker)[1].split('</section>')[0];
   for(const p of configured.products)assert.equal(block.includes('href="../collection/'+p.id+'.html"'),groups[p.kind].some(r=>r.item.id===p.id));
  }
  const route=l==='en'?'vintage-le-creuset-fondue-sets.html':'pieces-service-fondue-le-creuset-vintage.html';
  const guide=fs.readFileSync(l+'/guides/'+route,'utf8');
  assert.match(guide,/href="\.\.\/archive\/#cc-set-include-fondue"/);
 }
});
test('guide component link is conditional on actual unique archive section',()=>{
 const files={'/en/guides/vintage-le-creuset-fondue-sets.html':'<main><article>Guide</article></main>',
 '/en/archive/index.html':'<div class="cc-compare" id="cc-fondue-configuration-compare">Comparison</div><!--/cc-archive-comparison--><section class="archive-section cc-compare" id="cc-set-include-fondue">Parts</section>'};
 const run=()=>guide.connect({read:r=>files[r],isOwner:()=>true,esc});
 const route='/en/guides/vintage-le-creuset-fondue-sets.html';
 assert.match(run().get(route),/#cc-set-include-fondue/);
 files['/en/archive/index.html']=files['/en/archive/index.html'].replace(/<section[\s\S]*<\/section>/,'');
 assert.doesNotMatch(run().get(route),/#cc-set-include-fondue/);
});
