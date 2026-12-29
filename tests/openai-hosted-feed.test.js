'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const engine=require('../scripts/commerce/openai-hosted-feed.cjs');
const {serialize}=require('../scripts/commerce/openai-discovery-feed.cjs');
const {stage}=require('../scripts/pseo/archive-release/stage-pages.cjs');
const root=path.resolve(__dirname,'..'), site='https://cookandcollect.eu';
const market={profile:'merchant-confirmed',storeCountry:'FR',currency:'EUR',locale:'en',approvedTargets:['FR']};
const config={enabled:true,merchantProfile:market,supportedSalesTargets:['FR']};

function sandbox(fn){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cc-openai-hosted-'));
 try{return fn(tmp);}finally{fs.rmSync(tmp,{recursive:true,force:true});}
}

function fixture(dir){
 const id='real-like-cocotte',curatedId='real-like-curated';
 const set=(rel,body)=>{const file=path.join(dir,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,typeof body==='object'&&!Buffer.isBuffer(body)?JSON.stringify(body):body);};
 const item=(id,curated=false)=>{
  const src=curated?'selection':'items', cover=`${src}/${id}/cover.jpg`;
  return {id,title:'A used French pot',description:'Source annotation',price:'23€',sold:false,directSale:true,...(curated?{curated:true}:{}),cover,images:[cover]};
 };
 const one=item(id),two=item(curatedId,true);
 const lane={id:curatedId,status:'Available',forSale:true,productPage:true,title:two.title,description:two.description,condition:'Used, marks visible.'};
 const stock={items:[one,two],selection:[lane]};
 const facts=Object.fromEntries([[one,null],[two,lane]].map(([x,s])=>[x.id,{basis:engine.factBasis(x,s),brand:'An identified brand',description:'A used object, with marks.'}]));
 function paint(item,{canon,price,availability,sku,img,raw,status,directSale}={}){
  const u=`${site}/en/collection/${item.id}.html`,source=item.curated?'selection':'items';
  set(`${source}/${item.id}/info.json`,{price:raw??item.price,...(status?{status}:{}),...(directSale===false?{directSale:false}:{})});
  set(item.cover,Buffer.from('ffd8ffe00000ffd9','hex'));
  const pd={'@type':'Product',sku:sku??item.id,url:u,name:item.title,image:[site+'/'+(img??item.cover)],offers:{url:u,
    availability:'https://schema.org/'+(availability??'InStock'),itemCondition:'https://schema.org/UsedCondition',
    priceCurrency:'EUR',price:price??'23',seller:{name:'Cook & Collect'}}};
  set(`en/collection/${item.id}.html`,`<link rel="canonical" href="${canon??u}"><script type="application/ld+json">${JSON.stringify(pd)}</script><a id="enquire" data-enquiry="purchase"></a><a id="offer" data-enquiry="offer"></a>`);
 }
 const build=()=>set('manifest.json',stock);
 paint(one);paint(two);build();
 return {one,two,lane,stock,facts,build,paint,set,get:(settings=config,staged=null)=>engine.report(dir,{settings,facts,staged})};
}

test('disabled release does not read or publish checkout or geo config; wrong config cannot enable use',()=>sandbox(dir=>{
 assert.deepEqual(engine.report(dir,{settings:{enabled:false}}),{enabled:false,rows:[],csv:null});
 const f=fixture(dir);
 for(const patch of [{currency:'USD'},{storeCountry:'US'},{approvedTargets:['US']},{locale:'fr'}]){
  assert.throws(()=>f.get({...config,merchantProfile:{...market,...patch}}),/reviewed FR\/EUR/);
 }
 assert.throws(()=>f.get({...config,supportedSalesTargets:['FR','US']}),/Unexpected public shipping/);
}));

test('sheet schema encodes both lanes once and disables checkout and ads',()=>sandbox(dir=>{
 const f=fixture(dir),r=f.get();
 assert.equal(r.rows.length,2);
 assert.deepEqual(r.diagnostics.eligibleByLane,{regular:1,curated:1});
 for(const row of r.rows){
  assert.equal(row.condition,'used');assert.equal(row.availability,'in_stock');assert.equal(row.price,'23.00 EUR');
  assert.equal(row.is_ads_eligible,false);assert.equal(row.is_eligible_checkout,false);assert.equal(row.is_eligible_search,true);
  assert.deepEqual(row.target_countries,['FR']);
  assert.ok(!('gtin' in row)&&!('mpn' in row));
 }
 assert.doesNotMatch(r.csv,/selection\/.*\.html|unit_count|unverified/);
 assert.match(serialize([{...r.rows[0],title:'A "pot", used\nand worn'}],'csv'),/"A ""pot"", used\nand worn"/);
}));

test('same snapshot rebuild drops sold, reserved, withdrawn, missing and contradictory rows; no resurrection',()=>sandbox(dir=>{
 const f=fixture(dir);const {one,stock}=f;
 assert.equal(f.get().rows.length,2);
 one.sold=true;f.build();assert.equal(f.get().rows.length,1);
 assert.deepEqual(f.get().excluded,[{item_id:one.id,lane:'regular',reason:'out_of_stock'}]);
 one.sold=false;f.build();
 f.paint(one,{status:'Reserved'});assert.equal(f.get().rows.length,1);
 f.paint(one,{status:'Available'});assert.equal(f.get().rows.length,2);
 f.paint(one,{directSale:false});assert.equal(f.get().rows.length,1);
 f.paint(one);
 f.lane.status='Unknown';f.build();assert.equal(f.get().rows.length,1);
 f.lane.status='Available';f.lane.forSale=false;f.build();assert.equal(f.get().rows.length,1);
 stock.items.splice(0,1);f.build();assert.deepEqual(f.get().rows,[]);assert.equal(f.get().csv.trim().split('\n').length,1);
}));

test('new price tracks same SKU only when authoritative source and published Offer agree',()=>sandbox(dir=>{
 const f=fixture(dir);const {one}=f;
 one.price='42,90 €';f.build();
 assert.equal(f.get().rows.length,1);
 f.paint(one,{price:'42.90'});
 const row=f.get().rows.find(x=>x.item_id===one.id);
 assert.equal(row.price,'42.90 EUR');
 one.description='Edited evidence pending review';f.build();
 assert.equal(f.get().rows.length,1);
}));

test('canonical, visible shop context, product condition/price, image and stage parity reject drift',()=>sandbox(dir=>{
 const f=fixture(dir);const {one}=f;
 for(const options of [{availability:'SoldOut'},{img:'other.jpg'},{canon:site+'/fr/wrong.html'},{raw:'22€'},{sku:'different'}]){
  f.paint(one,options);assert.equal(f.get().rows.length,1);
 }
 f.paint(one);f.set(one.cover,Buffer.from('not a jpeg'));assert.equal(f.get().rows.length,1);
 f.paint(one);
 assert.deepEqual(f.get(config,new Map()).rows,[]);
 one.title='A new old stock pot never used';f.facts[one.id].basis=engine.factBasis(one,null);f.build();f.paint(one);
 assert.equal(f.get().rows.length,1);
 f.stock.items.push({...one});f.build();assert.throws(()=>f.get(),/duplicate public product/);
}));

test('real built catalogue dry run contains reviewed examples in both lanes, with no live config',async()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
 const r=engine.report(root,{preview:true});
 assert.equal(r.diagnostics.marketProfileConfirmed,false);
 assert.equal(r.diagnostics.counts.regular+r.diagnostics.counts.curated,manifest.items.length);
 assert.equal(r.excluded.length+r.rows.length,manifest.items.length);
 assert.deepEqual(r.excluded.map(x=>x.item_id),r.excluded.map(x=>x.item_id).sort());
 // Do not pin live stock totals. When reviewed active inventory exists, each
 // emitted SKU is a current genuine shop record and neither archive nor sold.
 for(const item of r.rows){
  const x=manifest.items.find(x=>x.id===item.item_id);
  assert.ok(x&&x.sold===false&&x.directSale===true);
  assert.match(item.url,/^https:\/\/cookandcollect\.eu\/en\/collection\//);
 }
 assert.equal(engine.report(root,{settings:{enabled:false}}).enabled,false);
});

test('the exact Pages staging entry point includes the unchanged France feed and a separate, stock-matched Europe candidate',()=>sandbox(dir=>{
 const dst=path.join(dir,'stage');stage(root,dst);
 assert.ok(fs.existsSync(path.join(dst,'manifest.json')));
 assert.ok(fs.existsSync(path.join(dst,engine.ROUTE)));
 assert.equal(fs.readFileSync(path.join(dst,engine.ROUTE),'utf8'),engine.report(root,{preview:true}).csv);
 const source=engine.report(root,{preview:true});
 const candidate=engine.projectEurope(source.rows);
 assert.equal(fs.readFileSync(path.join(dst,engine.EUROPE_ROUTE),'utf8'),serialize(candidate,'csv'));
 // The actual staged CSV bytes are logged as auditable release evidence; the
 // review gate compares these hashes to the approved prior deployment rather
 // than freezing unrelated stock or prices permanently in the regression suite.
 const hash=require('node:crypto').createHash;
 const digests=[engine.ROUTE,engine.EUROPE_ROUTE].map(route=>[route,hash('sha256').update(fs.readFileSync(path.join(dst,route))).digest('hex')]);
 console.log('Exact staged hosted feed SHA-256 '+JSON.stringify({rows:source.rows.length,digests}));
 const otherFields=({target_countries,...rest})=>rest;
 assert.deepEqual(candidate.map(otherFields),source.rows.map(otherFields));
 for(const row of candidate)assert.deepEqual(row.target_countries,['AT','BE','DE','ES','GB','IT','NL','PL','PT','RO']);
 const disabled=path.join(dir,'disabled');
 assert.equal(engine.writeToStage(root,disabled,new Map(),{enabled:false}),false);
 assert.equal(engine.writeFeedsToStage(root,disabled,new Map(),{enabled:false}),0);
 assert.ok(!fs.existsSync(path.join(disabled,engine.EUROPE_ROUTE)));
 assert.ok(!fs.existsSync(path.join(disabled,engine.ROUTE)));
 assert.ok(!fs.existsSync(path.join(dst,'scripts/commerce/openai-review-product-facts.json')));
}));

test('a private HTTP dry run returns valid CSV at the requested route, while its ordinary stage exposes no such file',async()=>{
 const preview=engine.report(root,{preview:true});
 assert.ok(preview.csv);
 const server=http.createServer((req,res)=>{
  if(req.url!=='/'+engine.ROUTE){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8'}).end(preview.csv);
 });
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).on('error',reject));
 try{
  const res=await fetch(`http://127.0.0.1:${server.address().port}/${engine.ROUTE}`);
  assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'text/csv; charset=utf-8');
  assert.equal(await res.text(),preview.csv);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('explicit reviewed brand and used condition on an existing source JSON can admit a new product without a separate facts entry',()=>sandbox(dir=>{
 const f=fixture(dir),x=f.one;
 delete f.facts[x.id];
 assert.equal(f.get().rows.length,1);
 const src=`items/${x.id}/info.json`, data={price:x.price,openaiDiscovery:{reviewed:true,brand:'Brand on item',condition:'used',description:'Used piece, with light wear.'}};
 f.set(src,data);
 assert.equal(f.get().rows.find(row=>row.item_id===x.id).brand,'Brand on item');
 data.openaiDiscovery.reviewed=false;f.set(src,data);
 assert.equal(f.get().rows.length,1);
 data.openaiDiscovery.reviewed=true;data.openaiDiscovery.condition='new';f.set(src,data);
 assert.equal(f.get().rows.length,1);
}));

test('Europe project disallows overlap, unsupported markets and malformed inputs',()=>sandbox(dir=>{
 const f=fixture(dir);
 const france=f.get().rows;
 for(const invalid of [['FR'],['US'],['EU'],['BE','BE'],[]])assert.throws(()=>engine.projectEurope(france,invalid),/Europe candidate scope/);
 assert.throws(()=>engine.projectEurope([{...france[0],target_countries:['FR','NL']}]),/validated France/);
 const sold=f.stock.items[0];
 sold.sold=true;f.build();
 const rows=engine.projectEurope(f.get().rows);
 assert.deepEqual(rows.map(row=>row.item_id),[f.two.id]);
 assert.deepEqual(engine.projectEurope([]),[]);
}));


test('reviewed never-used saucepan is new on both public offers and hosted discovery, not all vintage stock',()=>{
 const id='vintage-le-creuset-cast-iron-saucepan-orange-new-n';
 const raw=JSON.parse(fs.readFileSync(path.join(root,'items',id,'info.json')));
 const {reviewedNewCondition}=require('../scripts/commerce/reviewed-product-condition.cjs');
 assert.equal(reviewedNewCondition(raw),true);
 assert.equal(reviewedNewCondition({...raw,fr:{description:'État non établi'}}),false);
 assert.equal(reviewedNewCondition({...raw,description:'Condition not stated'}),false);
 assert.equal(reviewedNewCondition({...raw,openaiDiscovery:{...raw.openaiDiscovery,reviewed:false}}),false);
 for(const lang of ['en','fr']){
  const html=fs.readFileSync(path.join(root,lang,'collection',id+'.html'),'utf8');
  const p=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(x=>JSON.parse(x[1])).find(x=>x['@type']==='Product');
  assert.equal(p.offers.itemCondition,'https://schema.org/NewCondition');
 }
 const inventory=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))).items.find(p=>p.id===id);
 assert.equal(inventory.commercialCondition,undefined);
 assert.equal(inventory.openaiDiscovery,undefined);
 const {rows}=engine.report(root,{preview:true});
 const row=rows.find(p=>p.item_id===id);
 if(raw.sold===true||raw.directSale===false)assert.equal(row,undefined);
 else {assert.equal(row.condition,'new');assert.equal(row.price,require('../scripts/commerce/openai-discovery-feed.cjs').eur(raw.price));assert.equal(row.availability,'in_stock');}
 assert.ok(rows.some(p=>p.item_id!==id&&p.condition==='used'));
});

test('reviewed mixed Cuivralec set is one used bundle, explicitly disclosing which pieces are unused',()=>{
 const id='l-lecellier-cuivralec-graduated-copper-saucepans';
 const raw=JSON.parse(fs.readFileSync(path.join(root,'selection',id,'info.json')));
 const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
 const lane=m.selection.find(x=>x.id===id);
 const {reviewedMixedUsedSet}=require('../scripts/commerce/reviewed-product-condition.cjs');
 assert.equal(reviewedMixedUsedSet(raw,lane),true);
 assert.equal(reviewedMixedUsedSet(raw,null),false);
 assert.equal(reviewedMixedUsedSet(raw,{...lane,condition:'Brand new'}),false);
 assert.equal(reviewedMixedUsedSet(raw,{...lane,fr:{condition:'État non établi'}}),false);
 const {rows}=engine.report(root,{preview:true});
 const row=rows.find(p=>p.item_id===id);
 if(raw.status!=='Available')assert.equal(row,undefined);
 else {assert.equal(row.condition,'used');assert.match(row.description,/12 cm and 20 cm saucepans are unused/);assert.match(row.description,/other three show signs of use/);}
});
