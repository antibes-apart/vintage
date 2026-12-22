'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const buyer=require('../scripts/commerce/reviewed-buyer-checks.cjs');
const hosted=require('../scripts/commerce/openai-hosted-feed.cjs');
const active=[
 ['cousances-le-creuset-cast-iron-casserole-dish-mode','130'],
 ['le-creuset-cousances-doufeu-cast-iron-cocotte','120']
];
const sold='vintage-le-creuset-cast-iron-terrine-with-lid-whit';
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const get=id=>({...require('../items/'+id+'/info.json'),id,category:'Cocottes',directSale:true,sold:false});
function offer(html){
 return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1])).find(x=>x['@type']==='Product')?.offers;
}
test('buyer copy displays only for exact verified, available, regular descriptions and disappears on changes',()=>{
 for(const [id] of active) {
  const x=get(id);
  assert.match(buyer.render(x,'fr',esc),/cc-item-buyer-checks/);
  assert.match(buyer.render(x,'en',esc),/cc-item-buyer-checks/);
  for(const flags of [{sold:true},{sold:undefined},{directSale:false},{curated:true},{category:'Copper'},{description:'Same title, different data.'},{fr:{description:'Stale description'}},{id:sold}]) {
   assert.equal(buyer.render({...x,...flags},'en',esc),'');
   assert.equal(buyer.render({...x,...flags},'fr',esc),'');
  }
  assert.equal(buyer.render(x,'es',esc),'');
 }
});
test('bilingual regular canonical and discovery feeds retain price and active offers; sold item has no actions',()=>{
 const fr=hosted.report(process.cwd()).rows,feeds=[fr,hosted.projectEurope(fr)];
 for(const l of ['en','fr']){
  for(const [id,price] of active){
   const html=fs.readFileSync(l+'/collection/'+id+'.html','utf8');
   assert.match(html,/id="cc-item-buyer-checks"/);
   assert.match(html,/href="#enquire"/);
   const item=offer(html);
   assert.equal(item.price,price);
   assert.equal(item.availability,'https://schema.org/InStock');
   assert.equal(typeof item.price,'string');
   for(const feed of feeds){
    const row=feed.find(r=>r.item_id===id);
    assert.ok(row);
    assert.equal(row.price,price+'.00 EUR');
    assert.equal(row.availability,'in_stock');
    assert.equal(feed.some(r=>r.item_id===sold),false);
   }
  }
  const html=fs.readFileSync(l+'/collection/'+sold+'.html','utf8');
  assert.doesNotMatch(html,/data-enquiry=|id="cc-item-buyer-checks"/);
  assert.equal(offer(html).availability,'https://schema.org/SoldOut');
  assert.equal(offer(html).price,'85');
 }
});

test('existing recommendation selection offers matching regular items only, never archive, Curated, sold or stale rows',()=>{
 const current=JSON.parse(fs.readFileSync('manifest.json','utf8'));
 const commerce=require('../scripts/commerce/internal-ads.cjs');
 const now=1000000000;
 const snapshot=commerce.publishedStockSnapshot(current,now);
 for(const l of ['en','fr']){
  const options={locale:l,now,visitSeed:'test-visit-one',limit:3};
  const context={category:'Cocottes',maker:'cousances'};
  const r=commerce.recommend(current,snapshot,context,options);
  assert.ok(r.length>0);
  assert.ok(r.every(q=>q.href.startsWith('/'+l+'/collection/')&&q.maker==='cousances'&&q.category==='Cocottes'));
  assert.ok(r.every(q=>!current.selection.some(s=>s.id===q.id)&&current.items.some(s=>s.id===q.id&&s.sold===false)));
  assert.deepEqual(commerce.recommend(current,snapshot,{category:'Copper'},options),[]);
  assert.deepEqual(commerce.recommend(current,snapshot,{...context,model:'unsupported-candidate',strictModel:true},options),[]);
  assert.deepEqual(commerce.recommend(current,snapshot,context,{...options,now:now+commerce.SNAPSHOT_MAX_AGE_MS+1}),[]);
  const archived=fs.readFileSync(l+'/archive/reference-archive-cocottes.html','utf8');
  assert.equal(offer(archived),undefined);
 }
});

test('boxed fondue distinguishes the pictured case from listed contents in both languages',()=>{
 const id='vintage-le-creuset-fondue-set-complete-cast-iron-o';
 const item=require('../manifest.json').items.find(x=>x.id===id);
 for(const lang of ['en','fr']){
  const html=buyer.render(item,lang,esc);
  assert.match(html,lang==='en'?/six wooden-handled forks.*ask whether the case/:/six fourchettes.*reste à confirmer/);
  assert.ok(html.includes('href="../archive/#cc-fondue-configuration-compare"'));
  for(const flags of [{sold:true},{directSale:false},{curated:true},{images:[]},{description:''},{fr:{}},{id:'other'}])
   assert.equal(buyer.render({...item,...flags},lang,esc),'');
 }
});
