'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const buyer=require('../scripts/commerce/reviewed-buyer-checks.cjs');
const hosted=require('../scripts/commerce/openai-hosted-feed.cjs');
const id='vintage-le-creuset-cast-iron-saucepan-orange-new-n';
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const get=()=>JSON.parse(fs.readFileSync('manifest.json','utf8')).items.find(x=>x.id===id);
test('shape clarification depends on exact visible evidence and available ordinary catalogue status',()=>{
 const original=get(),x={...original,sold:false,directSale:true,curated:false},covers=x.images.filter(i=>i===x.cover);
 assert.equal(covers.length,1);assert.equal(buyer.orangeShapeEvidence(x),true);
 assert.equal(buyer.orangeShapeEvidence(x,()=>Buffer.from('changed photo')),false);
 assert.equal(buyer.orangeShapeEvidence(x,()=>{throw Error('missing photo');}),false);
 for(const l of ['en','fr']){
  const html=buyer.render(x,l,esc);
  assert.match(html,l==='en'?/Orange saucepan or Dutch oven\?/:/Casserole ou cocotte orange \?/);
  assert.match(html,l==='en'?/one side handle/:/un seul manche/);
  assert.equal((html.match(/href=/g)||[]).length,1);assert.ok(html.includes('href="../shop/vintage-le-creuset.html"'));
  assert.doesNotMatch(html,/collection\/.+\.html|\d+\s*(?:€|EUR)|in_stock|data-enquiry/);
  for(const flags of [{sold:true},{sold:undefined},{directSale:false},{curated:true},{category:'Cocottes'},{cover:'wrong.jpg'},{images:[]},{description:'different shape'},{fr:{description:'Autre forme'}},{id:'different'}])assert.equal(buyer.render({...x,...flags},l,esc),'');
 }
 assert.equal(buyer.render(x,'nl',esc),'');
});
test('existing FR and EN product is still canonical and keeps the original schema, offer and both feed rows',()=>{
 const x=get(),feeds=hosted.report(process.cwd()).rows;
 for(const l of ['en','fr']){
  const route=l+'/collection/'+id+'.html',html=fs.readFileSync(route,'utf8');
  if(x.sold===false&&x.directSale===true&&!x.curated)assert.match(html,/id="cc-item-buyer-checks"/);else assert.doesNotMatch(html,/id="cc-item-buyer-checks"/);
  assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+route+'"'));
  const product=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1])).find(x=>x['@type']==='Product');
  assert.equal(product.sku,id);
  assert.equal(product.offers.availability,x.sold?'https://schema.org/SoldOut':'https://schema.org/InStock');
  assert.equal(Number(product.offers.price),Number(x.price.replace(/[^0-9.,]/g,'').replace(',','.')));
  assert.ok(fs.existsSync(l+'/shop/vintage-le-creuset.html'));
 }
 for(const feed of [feeds,hosted.projectEurope(feeds)]){
  const row=feed.find(r=>r.item_id===id);
  if(x.sold||!x.directSale){assert.equal(row,undefined);continue;}
  assert.ok(row);assert.equal(row.price,Number(x.price.replace(/[^0-9.,]/g,'').replace(',','.')).toFixed(2)+' EUR');assert.equal(row.availability,'in_stock');assert.doesNotMatch(row.description,/one side handle, rather than|un seul manche, et non/);
 }
 assert.equal(x.category,'Saucepans & Casseroles');
});