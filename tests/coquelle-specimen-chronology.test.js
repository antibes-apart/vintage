'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const test=require('node:test');
const engine=require('../scripts/commerce/openai-hosted-feed.cjs');
const facts=require('../scripts/commerce/openai-reviewed-product-facts.json');
const root=path.resolve(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const id='raymond-loewy-la-coquelle-cocotte-le-creuset-ename';
const raw=JSON.parse(read(`selection/${id}/info.json`));
const data=JSON.parse(read('manifest.json'));
const item=data.items.find(x=>x.id===id),lane=data.selection.find(x=>x.id===id);
const scripts=html=>[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
test('Coquelle documentary clarification is pinned to the exact public photographs',()=>{
 for(const [rel,expected] of [['08.jpg','31d8eaf7885c95a76514194373622d4feaf4f04d'],['11.jpg','b355ad74925849771e6647e0677c937a05a7e2a7']]){
  const b=fs.readFileSync(path.join(root,'selection',id,rel));
  assert.equal(crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'),expected);
 }
 assert.equal(raw.maker,'Le Creuset');
 assert.equal(raw.designer,'Raymond Loewy');
 assert.match(raw.period,/1958.*production date of this example not established/);
 assert.match(raw.description,/2014 limited reissue/);
 assert.match(raw.marks,/two visible slotted screws \(originality not established\)/);
 assert.match(raw.fr.period,/1958.*date de fabrication de cet exemplaire non établie/);
 assert.match(raw.fr.description,/réédition limitée en 2014/);
 assert.match(raw.fr.marks,/deux vis à fente visibles \(origine du bouton non établie\)/);
});
test('Both localized collection owners and the curated catalogues agree with source and preserve commerce fields',()=>{
 assert.ok(item&&lane);
 for(const lang of ['en','fr']){
  const info=lang==='fr'?raw.fr:raw;
  const html=read(`${lang}/collection/${id}.html`);
  const p=scripts(html).find(x=>x['@type']==='Product');
  assert.equal(p.description,info.description);
  assert.equal(p.name,info.title);
  assert.ok(html.includes(`rel="canonical" href="https://cookandcollect.eu/${lang}/collection/${id}.html"`));
  assert.match(html,lang==='fr'?/date de fabrication de cet exemplaire non établie/:/production date of this example not established/);
  assert.match(html,lang==='fr'?/deux vis à fente visibles/:/two visible slotted screws/);
  assert.doesNotMatch(html,lang==='fr'?/bouton d['’]origine fixé par deux vis|Milieu du XXe siècle \(dessin de 1958\)/:/original knob fixed with two screws|Mid-20th century \(design 1958\)/);
  if(raw.status==='Available'){
   assert.equal(p.offers.availability,'https://schema.org/InStock');
   assert.equal(Number(p.offers.price),Number(raw.price.replace('€','')));
   assert.match(html,/data-purchasable="true"/);
   assert.match(html,/data-enquiry="purchase"/); assert.match(html,/data-enquiry="offer"/);
  }
  for(const name of lang==='en'?['curated-selection.html','curatedselection.html']:['curated-selection.html']){
   const curated=read(`${lang}/${name}`);
   const list=scripts(curated).find(x=>x['@type']==='ItemList');
   const row=list.itemListElement.map(x=>x.item).find(x=>x.url.endsWith('/'+id+'.html'));
   assert.ok(row,`${lang}/${name}`);
   assert.equal(row.description,info.description);
   const fields=row.additionalProperty.map(x=>x.value);
   assert.ok(fields.includes(info.period));assert.ok(fields.includes(info.marks));
   if(raw.status==='Available')assert.equal(Number(row.offers.price),Number(raw.price.replace('€','')));
  }
 }
});
test('Reviewed feed fact re-pin preserves independent factual copy and SKU admission',()=>{
 assert.equal(engine.factBasis(item,lane),facts[id].basis);
 assert.equal(facts[id].brand,'Le Creuset');
 assert.equal(facts[id].description,'Le Creuset La Coquelle cocotte. Used, with light wear and small edge nicks.');
 const r=engine.report(root,{preview:true});
 const row=r.rows.find(x=>x.item_id===id);
 if(raw.status==='Available'){
  assert.ok(row,'reviewed SKU must remain admitted');
  assert.equal(row.description,facts[id].description);
  assert.equal(row.brand,facts[id].brand);
  assert.equal(row.availability,'in_stock');
 }
});
