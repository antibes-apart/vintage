"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {compactCatalogue}=require("../scripts/commerce/dating-guide-ads-release.cjs");
const e=require("../scripts/commerce/internal-ads.cjs");
const shapeEvidence=require("../scripts/commerce/shape-stock-evidence.json");
const make=(id,description,extra={})=>({id,title:"An example from the shop",description,category:"Cocottes",
  price:"€90",cover:`items/${id}/cover.webp`,images:[`items/${id}/cover.webp`],sold:false,directSale:true,...extra});
const rows=Object.entries(shapeEvidence).map(([id,fact])=>make(id,fact.evidence));
const select=(catalogue,context,locale="en",age=0)=>{
  const now=Date.now();
  return e.recommend(catalogue,e.publishedStockSnapshot(catalogue,now-age),context,{locale,now,visitSeed:"test-preview",limit:12});
};
test("archive shape selection is typed, bilingual, and strict; rectangular hides without matching evidence",()=>{
  const feed=compactCatalogue({items:[...rows,make("guess","An oval handle",{catalogShape:"oval"})],selection:[]});
  assert.equal(feed.items.length,10);
  assert.ok(feed.items.every(x=>!("description" in x)));
  assert.equal(select(feed,{shape:"oval"}).length,7);
  assert.equal(select(feed,{shape:"round"}).length,2);
  assert.deepEqual(select(feed,{shape:"oval"}).map(x=>x.id),select(feed,{shape:"oval"},"fr").map(x=>x.id));
  for (const shape of ["rectangular","unknown"])assert.deepEqual(select(feed,{shape}),[]);
  assert.deepEqual(select(feed,{shape:"oval",category:"Terrines"}),[]);
  assert.deepEqual(select(feed,{shape:"oval"},"en",301000),[]);
});
test("archive shape never reintroduces sold, reserved, curated, duplicate, or changed shape evidence",()=>{
  const base=rows[0];
  const shape=shapeEvidence[base.id].shape;
  for (const [items,selection] of [
    [[{...base,sold:true}],[]],[[{...base,reserved:true}],[]],
    [[base],[{id:base.id}]],[[base,base],[]],
    [[{...base,description:"Round lid only"}],[]],
  ]) assert.deepEqual(select(compactCatalogue({items,selection}),{shape}),[]);
});
