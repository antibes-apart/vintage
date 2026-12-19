'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const feature=require('../scripts/pseo/archive-release/archive-shop-intents.cjs');
const data=require('../scripts/pseo/archive-release/archive-shop-intents.json');
const catalog=require('../manifest.json'),root=path.join(__dirname,'..');
const rack='lidded-saucepan-group-on-a-slotted-rack';
const footprint='measure-saucepan-footprint',covered='check-included-saucepan-lid';
const [floral,brown]=data.products.map(x=>x.id);
const setup=(source=catalog,config=data,where=root)=>feature.prepare({root:where,catalog:source,data:config});
const ids=(x,scope)=>x.select(scope).map(r=>r.item.id);
const source=patch=>({...catalog,items:catalog.items.map(x=>x.id===floral?{...x,...patch}:x)});
test('archive shop intent selects exact covered and footprint evidence before category ranking',()=>{
 const f=setup();
 assert.deepEqual(ids(f,footprint),[floral]);
 assert.deepEqual(ids(f,covered),[brown]);
 assert.deepEqual(ids(f,'complete-racked-set'),[]);
 assert.deepEqual(ids(f,'not-a-known-intent'),[]);
 assert.equal(f.scopeFor({slug:rack}),'complete-racked-set');
 assert.equal(f.scopeFor({slug:'unreviewed'}),null);
 assert.deepEqual(f.select(footprint,{slug:rack,category:'Other',brand:'other'}),[]);
 assert.deepEqual(ids(setup(source({price:'60€'})),footprint),[floral]);
});
test('archive shop intent fails closed for sold, Curated, missing facts, image and canonicals',()=>{
 const item=catalog.items.find(x=>x.id===floral);
 for(const p of [{sold:true},{status:'sold'},{status:'unknown'},{sold:undefined},
  {directSale:false},{curated:true},{hidden:true},{images:[]},{description:''},
  {fr:{...item.fr,description:'Description edited.'}},{description:item.description+' New details.'}]){
   assert.deepEqual(ids(setup(source(p)),footprint),[],JSON.stringify(p));
 }
 assert.deepEqual(ids(setup({...catalog,selection:[{id:floral}]}),footprint),[]);
 assert.deepEqual(ids(setup({...catalog,items:[...catalog.items,{...item,description:'Conflicting duplicate.'}]}),footprint),[]);
 assert.deepEqual(ids(setup(catalog,data,__dirname),footprint),[]);
 const wrong=structuredClone(data);wrong.products[0].photo.sha256='f'.repeat(64);
 assert.deepEqual(ids(setup(catalog,wrong),footprint),[]);
 assert.equal(feature.render(footprint,[],'fr',String,()=>{throw Error('Fallback not allowed')}),'');
});
test('generated archive hubs distinguish exact shop examples from reference-only archive groups',()=>{
 for(const lang of ['en','fr']){
  const page=fs.readFileSync(path.join(root,lang,'archive/index.html'),'utf8');
  for(const [scope,id,excluded] of [[footprint,floral,brown],[covered,brown,floral]]){
   const parts=page.split('id="cc-shop-intent-'+scope+'"');
   assert.equal(parts.length,2);
   const html=parts[1].split('<!--/cc-archive-shop-intent-->')[0];
   assert.ok(html.includes('href="../collection/'+id+'.html"'));
   assert.ok(!html.includes(excluded));
   assert.ok(!html.includes('Make an Offer')&&!html.includes('price'));
  }
  const r=fs.readFileSync(path.join(root,lang,'archive',rack+'.html'),'utf8');
  assert.ok(r.includes('archive-not-for-sale'));
  assert.ok(!r.includes('class="archive-available"')&&!r.includes('cc-shop-intent-'));
  assert.doesNotMatch(r,/"@type"\s*:\s*"Offer"/);
 }
});
