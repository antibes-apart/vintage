"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {eligibleProducts,categorize,recommend,SNAPSHOT_MAX_AGE_MS}=require("../scripts/commerce/internal-ads.cjs");
const DAY=86400000, NOW=Date.UTC(2026,11,14,9,30);
const item=(id,change={})=>({...{
 id,title:"Vintage Le Creuset cocotte",fr:{title:"Cocotte vintage Le Creuset"},category:"Cocottes",
 directSale:true,sold:false,price:"115€",cover:`items/${id}/cover.jpg`,images:[`items/${id}/cover.jpg`]
},...change});
const manifest=(items,selection=[])=>({items,selection});
const stock=(ids,change={})=>({checkedAt:NOW,source:"published-catalogue",records:ids.map(x=>typeof x==="string"?{id:x,availability:"available"}:x),...change});
const options={locale:"fr",now:NOW,limit:1,visitSeed:"test-visit"};
const guide={maker:"le-creuset",category:"Cocottes"};

test("real-shape data projection preserves locale, price, URL and photo",()=>{
 const [p]=eligibleProducts(manifest([item("regular")]),stock(["regular"]),options);
 assert.deepEqual(p,{id:"regular",title:"Cocotte vintage Le Creuset",titleLanguage:"fr",
 price:"115€",href:"/fr/collection/regular.html",image:"/items/regular/cover.jpg",
 maker:"le-creuset",category:"Cocottes",model:null,addedAt:null});
 assert.equal(eligibleProducts(manifest([item("regular",{fr:{title:"Vintage Le Creuset cocotte"}})]),stock(["regular"]),options)[0].titleLanguage,"fr");
});
test("curated flag and independent selection membership exclude all paths, including fallback",()=>{
 const m=manifest([item("featured",{curated:true}),item("overlap"),item("copper",{catalogBrand:"mauviel",category:"Copper"})],[{id:"overlap"}]);
 assert.deepEqual(recommend(m,stock(["featured","overlap","copper"]),guide,options),[]);
 assert.deepEqual(eligibleProducts(m,stock(["featured","overlap","copper"]),options).map(p=>p.id),["copper"]);
 assert.deepEqual(eligibleProducts({items:[item("orphan")]},stock(["orphan"]),options),[]);
});
test("static deny flags still win when a fresh status says available",()=>{
 const variants=[{sold:true},{sold:undefined},{reserved:true},{hidden:true},{directSale:false},{directSale:undefined},{forSale:false},{status:"Reserved"},{status:"Unavailable"},{status:"unknown"}];
 for (const flags of variants)
  assert.deepEqual(eligibleProducts(manifest([item("candidate",flags)]),stock(["candidate"]),options),[],JSON.stringify(flags));
});
test("explicit live availability required; rows, sources and clocks fail closed",()=>{
 const m=manifest([item("candidate")]);
 for(const snapshot of [null,stock([]),stock(["candidate","candidate"]),stock([{id:"candidate",availability:"reserved"}]),
  stock([{id:"candidate",availability:"sold"}]),stock([{id:"candidate",availability:"unavailable"}]),
  stock(["candidate"],{source:"untrusted"}),stock(["candidate"],{checkedAt:NOW+1}),
  stock(["candidate"],{checkedAt:NOW-SNAPSHOT_MAX_AGE_MS-1})])
  assert.deepEqual(recommend(m,snapshot,guide,options),[]);
});
test("regular catalogue change is reflected next call and zero-stock does not invent fallback",()=>{
 const a=item("available"), s=stock(["available"]);
 assert.equal(recommend(manifest([a]),s,guide,options).length,1);
 assert.deepEqual(recommend(manifest([{...a,sold:true}]),s,guide,options),[]);
 assert.deepEqual(recommend(manifest([]),s,guide,options),[]);
 assert.deepEqual(recommend(manifest([a]),stock([{id:a.id,availability:"reserved"}]),guide,options),[]);
});
test("bad media, foreign URL, unknown price, duplicate ID and unsupported locale are denied",()=>{
 for(const bad of [{cover:"selection/candidate/cover.jpg"},{cover:"https://example.com/image.jpg"},
  {cover:"items/candidate/../cover.jpg"},{cover:"items/candidate/missing.jpg"},{price:"ask"},{price:"0€"}])
  assert.deepEqual(recommend(manifest([item("candidate",bad)]),stock(["candidate"]),guide,options),[]);
 assert.deepEqual(recommend(manifest([item("duplicate"),item("duplicate",{sold:true})]),stock(["duplicate"]),guide,options),[]);
 assert.deepEqual(recommend(manifest([item("candidate")]),stock(["candidate"]),guide,{...options,locale:"de"}),[]);
});
test("Cousances and ambiguous maker attribution do not leak into Le Creuset",()=>{
 const a=item("a",{title:"Cousances par Le Creuset cocotte"}), b=item("b",{title:"Unknown cocotte with Le Creuset lid"});
 assert.equal(categorize(a).maker,"cousances");
 assert.equal(categorize(b).maker,null);
 assert.deepEqual(recommend(manifest([a,b]),stock(["a","b"]),guide,options),[]);
 assert.equal(recommend(manifest([a]),stock(["a"]),{maker:"cousances",category:"Cocottes"},options)[0].id,"a");
});
test("match category and maker, prioritize an explicit contextual model over age",()=>{
 const a=item("older"), b=item("model",{catalogModel:"la-mama"}), c=item("other",{category:"Fondues"});
 const s=stock([{id:"older",availability:"available",addedAt:NOW-365*DAY},"model","other"]);
 for(let i=0;i<20;i++) assert.equal(recommend(manifest([a,b,c]),s,{...guide,model:"la-mama"},{...options,visitSeed:String(i)})[0].id,"model");
 assert.deepEqual(recommend(manifest([a,b,c]),s,{...guide,category:"typo"},options),[]);
 assert.deepEqual(recommend(manifest([a]),s,{...guide,excludeId:"older"},options),[]);
});
test("rotate eligible equals, weight verified old stock without making it exclusive",()=>{
 const rows=[item("older"),item("newer")];
 const s=stock([{id:"older",availability:"available",addedAt:NOW-180*DAY},{id:"newer",availability:"available",addedAt:NOW}]);
 const picks=new Map();
 for(let i=0;i<600;i++){
  const o={...options,visitSeed:`visit-${i}`};const id=recommend(manifest(rows),s,guide,o)[0].id;
  assert.equal(recommend(manifest([...rows].reverse()),s,guide,o)[0].id,id);
  picks.set(id,(picks.get(id)??0)+1);
 }
 assert.ok(picks.get("older")>330 && picks.get("older")<510,JSON.stringify([...picks]));
 assert.ok(picks.get("newer")>0);
});
test("unverified age stays unknown and no output is selected without a visit seed",()=>{
 assert.equal(eligibleProducts(manifest([item("a")]),stock([{id:"a",availability:"available",addedAt:NOW+DAY}]),options)[0].addedAt,null);
 assert.deepEqual(recommend(manifest([item("a")]),stock(["a"]),guide,{...options,visitSeed:""}),[]);
});
test("owner Available/Sold workflow uses the fresh published manifest itself",()=>{
 const {publishedStockSnapshot}=require("../scripts/commerce/internal-ads.cjs");
 const fresh=manifest([item("regular"),item("sold",{sold:true}),item("invalid",{sold:undefined}),item("premium",{curated:true})]);
 assert.deepEqual(eligibleProducts(fresh,publishedStockSnapshot(fresh,NOW),options).map(p=>p.id),["regular"]);
 const next=manifest(fresh.items.map(p=>p.id==="regular"?{...p,sold:true}:p));
 assert.deepEqual(eligibleProducts(next,publishedStockSnapshot(next,NOW),options),[]);
 assert.deepEqual(eligibleProducts(next,publishedStockSnapshot(fresh,NOW),options),[]);
});
test("an early featured item is not repeated in the editorial recommendations",()=>{
 const db=manifest([item("early"),item("later")]),s=stock(["early","later"]);
 assert.deepEqual(recommend(db,s,{...guide,excludeIds:["early"]},options).map(p=>p.id),["later"]);
 assert.deepEqual(recommend(db,s,{...guide,excludeIds:["early","later"]},options),[]);
});
test("a branded lid alone is not used to promote its body as Le Creuset",()=>{
 const a=item("yellow",{title:"Vintage yellow Dutch oven with Le Creuset lid, size G",catalogBrand:"le-creuset"});
 assert.equal(categorize(a).maker,null);
 assert.deepEqual(recommend(manifest([a]),stock(["yellow"]),guide,options),[]);
});
