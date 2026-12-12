'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {renderShop,productLinks}=require('../scripts/pseo/shop-model-comparisons.cjs');
const {comparisons:[m],guides:[guide]}=require('../scripts/pseo/shop-model-comparisons.json');
const en=(items)=>renderShop({
 code:'en',category:m.category,items,isPurchasable:item=>!item.sold&&item.directSale!==false,
 strings:{collectionStatusSold:'Sold',collectionStatusNotForSale:'Not for sale',collectionStatusAvailable:'Available'},
 guideExists:()=>false
});
const root=(route)=>fs.readFileSync(route,'utf8');
test('compares documented measurements without guessing their axis or compatibility',()=>{
 const html=en(m.pieces.map(({id})=>({id})));
 assert.match(html,/not a 16 cm diameter/);
 assert.match(html,/31 cm but does not state where/);
 assert.match(html,/No measurement is stated/);
 assert.equal((html.match(/<li>/g)||[]).length,2);
});
test('retains sold/reserved examples, drops unavailable routes rather than leaking dead links',()=>{
 const items=m.pieces.map(({id},index)=>({id,sold:index===0,reserved:index===1}));
 const html=en(items);
 assert.match(html,/\(Sold\)/); assert.match(html,/\(Reserved\)/);
 assert.doesNotMatch(html,/\(Available\)/);
 assert.equal(en([items[0],{...items[1],hidden:true}]),'');
 assert.equal(productLinks({code:'en',id:items[0].id,items:[items[0]],guideExists:()=>false}).length,0);
});
test('only approved FR products link to an actually generated FR guide',()=>{
 for(const id of guide.items){
  assert.equal(productLinks({code:'fr',id,items:[],guideExists:()=>false}).length,0);
  assert.match(productLinks({code:'fr',id,items:[],guideExists:()=>true})[0].href,/cocotte-cousances-24-dimensions/);
  assert.equal(productLinks({code:'en',id,items:[],guideExists:()=>true}).length,0);
 }
});
test('generated EN shop and Model 16 products link in both directions',()=>{
 const s=root('en/shop/vintage-cousances.html');
 assert.match(s,/id="compare-cousances-model-16"/);
 for(const {id} of m.pieces){
  assert.ok(s.includes('../collection/'+id+'.html'));
  const html=root('en/collection/'+id+'.html');
  assert.match(html,/href="\.\.\/shop\/vintage-cousances\.html#compare-cousances-model-16"/);
  assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/en/collection/'+id+'.html"'));
  assert.ok(html.includes('hreflang="fr" href="https://cookandcollect.eu/fr/collection/'+id+'.html"'));
 }
});
test('generated FR listings and shop reach the existing 24 guide and it links back',()=>{
 const g=root('fr/guides/'+guide.guide+'.html');
 assert.ok(g.includes('rel="canonical" href="https://cookandcollect.eu/fr/guides/'+guide.guide+'.html"'));
 for(const id of guide.items){
  assert.ok(g.includes('href="../collection/'+id+'.html"'));
  assert.ok(root('fr/collection/'+id+'.html').includes('href="../guides/'+guide.guide+'.html"'));
 }
 assert.ok(root('fr/shop/vintage-cousances.html').includes('href="../guides/'+guide.guide+'.html"'));
});
