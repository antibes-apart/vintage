"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {renderPreview}=require("../scripts/commerce/dating-guide-ads-preview.cjs");
const {shouldShow}=require("../js/internal-ads.js");
const now=Date.UTC(2026,11,14,9,40);
const product=(id,change={})=>({id,title:"Le Creuset cocotte & reserved markup <img>",category:"Cocottes",price:"100€",
 sold:false,directSale:true,cover:`items/${id}/cover.jpg`,images:[`items/${id}/cover.jpg`],...change});
const manifest={items:[product("regular"),product("curated",{curated:true}),product("excluded-list"),product("reserved"),product("sold",{sold:true})],selection:[{id:"excluded-list"}]};
const snapshot={source:"published-catalogue",checkedAt:now,records:manifest.items.map(({id})=>({id,availability:id==="reserved"?"reserved":"available"}))};
function fixture(locale){
 const curated=locale==="fr"?"curated-selection.html":"curatedselection";
 return `<!doctype html><html lang="${locale}"><head>
 <title>Existing guide title</title><link rel="canonical" href="https://cookandcollect.eu/${locale}/guides/le-creuset-dating-guide.html">
 <link rel="alternate" hreflang="en" href="https://cookandcollect.eu/en/guides/le-creuset-dating-guide.html">
 <link rel="alternate" hreflang="fr" href="https://cookandcollect.eu/fr/guides/le-creuset-dating-guide.html">
 <script type="application/ld+json">{"@type":"Article"}</script></head><body>
 <nav><a href="../${curated}" class="nav-highlight">Premium navigation unaffected</a></nav>
 <main><article class="guide"><h1>Existing editorial heading</h1>
 <p class="guide-intro">Untouched editorial evidence</p>
 <p class="guide-shop-links" data-dating-quick-links>Existing shipping links</p>
 <section class="guide-section" id="dating-step-2"><p>Base identification</p></section>
 <section class="guide-section" id="dating-step-6"><p>Enamel identification</p></section>
 <p class="guide-cta"><a href="../${curated}">Legacy premium promotion.</a></p>
 <section class="guide-section guide-shop" aria-labelledby="guide-shop-heading"><h2 id="guide-shop-heading">Existing shop title</h2><a href="../collection/sold.html">Available</a></section>
 </article></main><script src="../../js/track.js?v=2" data-api="production" defer></script></body></html>`;
}
const base={manifest,snapshot,visitSeed:"test-visit",now};
for(const locale of ["fr","en"]){
 test(locale+" preview keeps SEO and editorial elements and uses photo-led introduction and inline placements with only regular stock",()=>{
  const input=fixture(locale), out=renderPreview(input,{...base,locale});
  for(const re of [/<title>.*?<\/title>/,/<link rel="canonical".*?>/,/<link rel="alternate" hreflang="en".*?>/,/<link rel="alternate" hreflang="fr".*?>/,/<script type="application\/ld\+json">.*?<\/script>/,/<h1>.*?<\/h1>/,/<p class="guide-intro">.*?<\/p>/]) assert.equal(out.match(re)?.[0],input.match(re)?.[0]);
  assert.match(out,/name="robots" content="noindex,nofollow"/);
  assert.match(out,/Premium navigation unaffected/);
  assert.match(out,/data-dating-quick-links><a class="cc-cro-button" data-cc-cro-fallback href="https:\/\/cookandcollect\.eu\/(?:fr\/)?"/);
  assert.equal((out.match(/data-cc-cro-slot="inline"/g)||[]).length,2);
  assert.match(out,/data-cc-cro-slot="lead"[\s\S]*?<img[^>]+cover\.jpg[\s\S]*?<p class="guide-intro">/);
  assert.equal((out.match(/data-cc-cro-slot="(?:mobile|desktop)"[^>]* hidden/g)||[]).length,2);
  assert.equal((out.match(new RegExp(`href="https://cookandcollect.eu/${locale}/collection/regular.html"`,"g"))||[]).length,5);
  assert.doesNotMatch(out,/\/collection\/(?:curated|excluded-list|sold|reserved)\.html|Legacy premium promotion|track\.js|<img><\/span>/);
  assert.match(out,/Le Creuset cocotte &amp; reserved markup &lt;img&gt;/);
  assert.match(out,/loading="lazy" decoding="async" alt=""/);
 });
 test(locale+" zero or stale stock leaves only regular shop navigation, no empty/sidebar markup",()=>{
  for(const status of [null,{...snapshot,checkedAt:now-600000}]){
   const out=renderPreview(fixture(locale),{...base,locale,snapshot:status});
   assert.doesNotMatch(out,/data-cc-cro-slot|data-cc-cro-dismiss|\/collection\/sold\.html/);
   assert.match(out,/data-cc-cro-fallback/);
  }
 });
}
test("canonical or input template drift is rejected rather than rewriting the wrong route",()=>{
 assert.throws(()=>renderPreview(fixture("en"),{...base,locale:"fr"}),/locale or canonical/);
 assert.throws(()=>renderPreview(fixture("en").replace("data-dating-quick-links","unrelated-marker"),{...base,locale:"en"}),/boundary changed/);
});
test("mobile threshold 25%, all requested phone widths and focus/inline suppression",()=>{
 const state={progress:.25,inlineVisible:false,interactiveFocus:false,tallEnough:true,width:390,viewportHeight:844};
 assert.equal(shouldShow({...state,progress:.249}).mobile,false);
 for(const width of [320,375,390,430])assert.deepEqual(shouldShow({...state,width}),{mobile:true,desktop:false});
 for(const change of [{inlineVisible:true},{interactiveFocus:true},{viewportHeight:400},{progress:.97},{tallEnough:false}])
  assert.equal(shouldShow({...state,...change}).mobile,false);
});
test("desktop rail appears only when there is space; tablet stays inline-only",()=>{
 const state={progress:.4,inlineVisible:false,interactiveFocus:false,tallEnough:true,viewportHeight:900};
 assert.deepEqual(shouldShow({...state,width:768}),{mobile:false,desktop:false});
 assert.deepEqual(shouldShow({...state,width:1319}),{mobile:false,desktop:false});
 assert.deepEqual(shouldShow({...state,width:1320}),{mobile:false,desktop:true});
});

test("dismissal persists on same-tab reload and locale switch, not in fresh storage",()=>{
 const {dismissal}=require("../js/internal-ads.js");
 const makeStorage=()=>{const map=new Map();return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}};
 const storage=makeStorage(), en=dismissal(()=>storage);
 assert.equal(en.value,false);
 en.dismiss();
 assert.equal(en.value,true);
 assert.equal(dismissal(()=>storage).value,true);
 assert.equal(dismissal(()=>makeStorage()).value,false);
});
test("blocked or failing session storage does not prevent in-page dismissal",()=>{
 const {dismissal}=require("../js/internal-ads.js");
 for(const getter of [()=>{throw Error("blocked");},()=>({getItem:()=>null,setItem:()=>{throw Error("quota");}})]){
  const state=dismissal(getter);assert.equal(state.value,false);
  assert.doesNotThrow(()=>state.dismiss());assert.equal(state.value,true);
 }
});
test("ad and duplicate status flags are fail-closed in all four placements",()=>{
 for(const locale of ["fr","en"]){
  const out=renderPreview(fixture(locale),{...base,locale,snapshot:{...snapshot,records:[
   ...snapshot.records,{id:"regular",availability:"available"}
  ]}});
  assert.doesNotMatch(out,/data-cc-cro-slot|\/collection\/(?:curated|sold|reserved|excluded-list)\.html/);
  const updated=renderPreview(fixture(locale),{...base,locale,manifest:{...manifest,items:manifest.items.map(p=>p.id==="regular"?{...p,sold:true}:p)}});
  assert.doesNotMatch(updated,/data-cc-cro-slot/);
 }
});
