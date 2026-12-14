"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {resolve,compose}=require("../scripts/commerce/shared-placement-preview.cjs");
const {publishedStockSnapshot}=require("../scripts/commerce/internal-ads.cjs");
const now=Date.UTC(2026,11,14,12);
const product=(id,change={})=>({id,title:"Le Creuset cocotte",fr:{title:"Cocotte"},category:"Cocottes",
 directSale:true,sold:false,price:"100€",cover:`items/${id}/cover.jpg`,images:[`items/${id}/cover.jpg`],...change});
const manifest={items:[product("creuset",{catalogBrand:"le-creuset"}),product("cousances",{catalogBrand:"cousances"}),product("cousances-curated",{catalogBrand:"cousances"}),product("cousances-sold",{catalogBrand:"cousances",sold:true}),product("fondue",{catalogBrand:"le-creuset",category:"Fondues"})],selection:[{id:"cousances-curated"}]};
const snapshot=publishedStockSnapshot(manifest,now);
const input={manifest,snapshot,now,visitSeed:"test-seed"};
const ar="/fr/archive/cocotte-documentee.html";
const cousances="/fr/guides/cocotte-cousances-24-dimensions.html";
const record={schema_version:"1",slug:"cocotte-documentee",brand:"cousances",category:"Cocottes"};
const allowed=new Set([ar,cousances,"/en/guides/vintage-le-creuset-fondue-sets.html","/fr/guides/pieces-service-fondue-le-creuset-vintage.html","/fr/guides/vintage-french-copper-cookware.html","/fr/guides/vintage-french-champagne-buckets.html","/fr/shop/vintage-cousances.html","/en/guides/le-creuset-dating-guide.html","/en/guides/next.html","/fr/archive/reference-archive-cocottes.html"]);
function html(route){
 const l=route.split("/")[1];
 const extra=route.includes("/archive/")?'<p class="archive-not-for-sale">Not for sale</p><section class="archive-available"><a href="/fr/collection/curated.html">Prior promo</a></section>':'<section class="guide-section guide-shop"><a href="/fr/collection/curated.html">Prior promo</a></section>';
 return `<html lang="${l}"><head><link rel="canonical" href="https://cookandcollect.eu${route}"><link rel="alternate" hreflang="${l}" href="https://cookandcollect.eu${route}"></head><body><main><h1>Editorial owner</h1>${extra}</main><script src="../../js/track.js?v=2"></script></body></html>`;
}
function get(route,kind,extra={},over={}){
 return compose({...input,html:html(route),page:{route,kind,...extra},approvedRoutes:allowed,...over});
}
test("Cousances reference only promotes regular matching Cousances and removes duplicate merch in preview",()=>{
 const r=get(cousances,"editorial");
 assert.equal(r.status,"stock-preview");assert.deepEqual(r.picks,["cousances"]);
 assert.match(r.html,/Cocottes Cousances en boutique/);
 assert.doesNotMatch(r.html,/Prior promo|track\.js|cousances-sold|cousances-curated/);
 assert.match(r.html,/cc-shared-placement-preview/);assert.match(r.html,/noindex,nofollow/);
 assert.ok(r.html.includes(`<link rel="canonical" href="https://cookandcollect.eu${cousances}">`));
});
test("copper and champagne avoid unrelated fallback; repair guide avoids complete sets",()=>{
 for(const route of ["/fr/guides/vintage-french-copper-cookware.html","/fr/guides/vintage-french-champagne-buckets.html","/fr/guides/pieces-service-fondue-le-creuset-vintage.html"]){
  const r=get(route,"editorial");assert.equal(r.status,"no-stock");assert.doesNotMatch(r.html,/data-cc-cro-slot|Prior promo/);
 }
 assert.deepEqual(get("/en/guides/vintage-le-creuset-fondue-sets.html","editorial").picks,["fondue"]);
});
test("typed specimen ad is separate from historical record; unknown, linked and mismatched records fail closed",()=>{
 const r=get(ar,"archive-specimen",{record});assert.deepEqual(r.picks,["cousances"]);
 assert.match(r.html,/archive-not-for-sale">Not for sale/);
 assert.match(r.html,/Les pièces documentées dans l’archive ne sont pas à vendre/);
 assert.doesNotMatch(r.html,/Prior promo|creuset.html/);
 for(const t of [{...record,brand:"other"},{...record,shop_item:"cousances"},{...record,slug:"different"}])
  assert.equal(get(ar,"archive-specimen",{record:t}).html,undefined);
 const theme=get("/fr/archive/reference-archive-cocottes.html","archive-theme");
 assert.deepEqual([...theme.picks].sort(),["cousances","creuset"]);
});
test("a future PSEO guide uses family and strict documented model, never a conflicting fallback",()=>{
 assert.equal(resolve({route:"/en/guides/next.html",kind:"programmatic",family:"cousances"},allowed).status,"eligible");
 const route="/en/guides/next.html";
 assert.deepEqual(get(route,"programmatic",{family:"cousances",model:"model-16"}).picks,[]);
 const withModel={...manifest,items:manifest.items.map(x=>x.id==="cousances"?{...x,catalogModel:"model-16"}:x)};
 assert.deepEqual(get(route,"programmatic",{family:"cousances",model:"model-16"},{manifest:withModel,snapshot:publishedStockSnapshot(withModel,now)}).picks,["cousances"]);
 assert.equal(get(route,"editorial",{family:"cousances"}).html,undefined);
});
test("old snapshot, wrong canonical, unknown locale and protected owners do not get placements",()=>{
 const r=get(cousances,"editorial",{},{now:now+301000});assert.equal(r.status,"no-stock");
 assert.doesNotMatch(r.html,/data-cc-cro-slot/);
 assert.equal(get(cousances,"editorial",{},{html:html(ar)}).status,"source-owner-mismatch");
 assert.equal(get("/fr/shop/vintage-cousances.html","editorial").status,"existing-shop-grid");
 assert.equal(get("/en/guides/le-creuset-dating-guide.html","programmatic",{family:"cousances"}).status,"existing-pilot");
 assert.equal(resolve({route:"/nl/guides/cousances-doufeu.html",kind:"editorial"},new Set(["/nl/guides/cousances-doufeu.html"])).status,"unknown-owner");
});
test("shared PSEO template has an opt-in hook; armed rendering ignores even explicit promo context",()=>{
 const {standalone}=require("../scripts/pseo/archive-release/view.cjs");
 const route="/en/guides/next.html",row={locale:"en",route,intentId:"future-cousances",title:"A documented guide",description:"Description",sections:[],links:[]};
 const context={family:"cousances",approvedRoutes:allowed,...input};
 const plain=standalone(row,[],{index:true});
 assert.equal(standalone(row,[],{index:true,commercePreview:context}),plain);
 const result=standalone(row,[],{index:false,commercePreview:context});
 assert.match(result,/cc-shared-placement-preview/);
 assert.equal((result.match(/content="noindex,nofollow"/g)||[]).length,1);
 assert.match(result,/\/en\/collection\/cousances\.html/);
 assert.doesNotMatch(result,/\/en\/collection\/cousances-curated\.html/);
});
