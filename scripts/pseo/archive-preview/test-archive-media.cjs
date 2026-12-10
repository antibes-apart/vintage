"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const { renderCards,renderGallery,selectPhotos,getDestination,mediaURL,siteRoute,TTL_MS }=require("./archive-media.cjs");
const SITE="https://cookandcollect.eu";
const CDN="https://images.cookandcollect.eu";
const instant=Date.parse("2026-12-10T18:00:00Z");
const opts={ now:instant,locale:"en",fallbackLocale:"en" };
const asset=(ownerId,purpose,other={})=>({rights:"cleared",ownerId,width:1200,height:800,purposes:[purpose],...other});
const paths={available:"/en/collection/item-a.html",reserved:"/en/collection/item-b.html",sold:"/en/collection/item-c.html",unknown:"/en/collection/item-d-.html",archive:"/en/archive/example-e.html"};
const srcs={available:"/items/item-a/cover.jpg",mark:"/items/item-a/3.jpg",sold:"/selection/item-c/1.jpg",archive:CDN+"/archive/example-e/1-a9cd8ef0-1600.jpg"};
const rows=Object.entries(paths).map(([state,sourcePath])=>({id:state,label:"Sample "+state,state,sourcePath,photos:[],observations:[]}));
for(const r of rows) if(srcs[r.state])r.photos.push({path:srcs[r.state],purpose:"overview",alt:"Cast iron profile — "+r.state});
rows[0].photos.push({path:srcs.mark,purpose:"mark",alt:'Base shows A & B <not C>'});
function getPolicy(){
  return {routes:Object.fromEntries(rows.map(r=>[r.sourcePath,{ownerId:r.id,kind:r.state==="archive"?"archive":"product",state:r.state,verifiedStock:true,purchasable:r.state==="available",reservationState:r.state==="available"?"none":"blocked",checkedAt:"2026-12-10T17:55:00Z"}])),
    assets:{[srcs.available]:asset("available","overview"),[srcs.mark]:asset("available","mark"),[srcs.sold]:asset("sold","overview"),[srcs.archive]:asset("archive","overview")}};
}
test("Cards distinguish five states and keep sold and archived destinations",()=>{
  const text=renderCards(rows,getPolicy(),opts);
  for(const s of Object.keys(paths))assert.match(text,new RegExp('data-state="'+s+'"'));
  assert.ok(text.includes(SITE+paths.sold)); assert.ok(text.includes(SITE+paths.archive));
  assert.match(text,/Archived example/); assert.match(text,/View archived object/);
  assert.match(text,/loading="lazy" decoding="async"/);assert.match(text,/width="1200" height="800"/);
  assert.ok(!text.includes("Buy now"));
});
test("A row neither overrides trusted stock nor links to another object's destination",()=>{
  const policy=getPolicy();
  const destination=(r,p=policy,o=opts)=>getDestination(r,p,o);
  assert.equal(destination({...rows[0],state:"sold"}).state,"unknown");
  assert.equal(destination({...rows[0],sourcePath:paths.sold}).href,null);
  assert.equal(destination({...rows[0],sourcePath:paths.archive}).href,null);
  assert.equal(destination({...rows[4],sourcePath:paths.available}).href,null);
  assert.equal(destination(rows[0],{}).href,null);
  assert.equal(destination(rows[0],policy,{...opts,now:instant+TTL_MS}).state,"unknown");
  assert.equal(destination(rows[0],policy,{...opts,now:instant-600000}).state,"unknown");
  policy.routes[paths.available].reservationState="pending";
  assert.equal(destination(rows[0]).state,"unknown");
});
test("Archive is never stock, including manipulated archive values",()=>{
  const policy=getPolicy();
  Object.assign(policy.routes[paths.archive],{verifiedStock:true,purchasable:true,reservationState:"none",state:"available"});
  assert.deepEqual(getDestination({...rows[4],state:"available"},policy,opts),{href:SITE+paths.archive,state:"archive"});
  assert.deepEqual(getDestination({...rows[4],state:"archive",sourcePath:paths.available},policy,opts),{href:null,state:"archive"});
});
test("Only checked routes, exact owners, and explicit locale alternates are accepted",()=>{
  assert.equal(siteRoute(paths.unknown).slug,"item-d-");
  for(const v of ["//cookandcollect.eu/en/archive/x.html","https://cookandcollect.eu.evil/en/archive/x.html","/en/archive/x.html?query","/en/archive/../x.html","/en/archive/index.html","/en/archive/x%2ey.html","/en/archive/x.html\n"]){
    assert.equal(siteRoute(v),null,v);
  }
  const p=getPolicy();
  assert.equal(getDestination(rows[0],p,{locale:"fr",now:instant}).href,null);
  const french="/fr/collection/item-a.html";
  p.routes[french]={...p.routes[paths.available]};
  assert.equal(getDestination(rows[0],p,{locale:"fr",now:instant}).href,SITE+french);
  p.routes[french].verified=false;
  assert.equal(getDestination(rows[0],p,{locale:"fr",now:instant}).href,null);
  assert.match(renderCards([rows[4]],p,{locale:"fr",fallbackLocale:"en"}),/Voir la fiche d’archive/);
});
test("Gallery prioritizes the selected purpose, then balances objects, deterministically",()=>{
  const p=getPolicy();
  let selected=selectPhotos(rows,p,{...opts,purpose:"mark",limit:3});
  assert.equal(selected[0].url,SITE+srcs.mark);assert.equal(new Set(selected.map(x=>x.rowId)).size,2);
  assert.deepEqual(selectPhotos([...rows].reverse(),p,{...opts,purpose:"mark",limit:3}),selected);
  const html=renderGallery(rows,p,{...opts,purpose:"mark",limit:3});
  assert.match(html,/Base shows A &amp; B &lt;not C&gt;/);
  assert.equal(renderGallery(rows,p,{...opts,limit:0}),"");
  assert.equal(renderGallery(rows,{},opts),"");
});
test("Rights or ownership mismatch, hidden archive photos and off-origin URLs fail closed",()=>{
  const p=getPolicy();
  assert.ok(mediaURL(srcs.archive)); assert.ok(mediaURL(SITE+srcs.available));
  for(const v of ["//images.cookandcollect.eu/archive/abc/1-12345678-800.jpg","/photos/abcdef.webp","https://www.catawiki.com/1.jpg","/items/a/../1.jpg",SITE+":8080/items/a/1.jpg",SITE+"/items/a/1.jpg#fragment",CDN+"/other/x.webp"]){
    assert.equal(mediaURL(v),null,v);
  }
  p.assets[srcs.available].rights="unreviewed";
  p.assets[srcs.mark].ownerId="another-object";
  assert.equal(selectPhotos([rows[0]],p,opts).length,0);
  assert.equal(renderGallery([rows[0],rows[0]],getPolicy(),opts),"");
});
test("Verified variants produce a responsive WebP while invalid siblings do not",()=>{
  const p=getPolicy();
  p.assets[srcs.available].variants=[
    {path:"/items/item-a/cover-480.webp",width:480,height:320,verified:true,sha256:"a".repeat(64)},
    {path:"/items/item-a/cover-800.webp",width:800,height:533,verified:true,sha256:"b".repeat(64)},
    {path:"/items/item-a/cover-500.webp",width:500,height:87,verified:true,sha256:"c".repeat(64)},
    {path:"/items/item-b/cover-720.webp",width:720,height:480,verified:true,sha256:"d".repeat(64)},
    {path:"/items/item-a/cover-600.webp",width:600,height:400,verified:false,sha256:"e".repeat(64)}
  ];
  const html=renderCards([rows[0]],p,opts);
  assert.ok(html.includes('src="'+SITE+'/items/item-a/cover-480.webp"'));
  for(const token of ["cover-480.webp 480w","cover-800.webp 800w","cover.jpg 1200w"," sizes="])assert.ok(html.includes(token));
  for(const token of ["cover-500","cover-720","cover-600"])assert.ok(!html.includes(token));
});
