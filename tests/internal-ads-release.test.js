"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),vm=require("node:vm");
const {releaseShell,compactCatalogue,writeAssets,removeAssets}=require("../scripts/commerce/dating-guide-ads-release.cjs");
const product=(id,change={})=>({id,title:"Le Creuset cocotte",fr:{title:"Cocotte Le Creuset"},category:"Cocottes",
 directSale:true,sold:false,description:"must not be copied",price:"100€",cover:`items/${id}/cover.jpg`,images:[`items/${id}/cover.jpg`],...change});
const manifest={items:[product("valid"),product("curated",{curated:true}),product("premium-membership"),product("duplicate"),product("duplicate",{sold:true}),product("sold",{sold:true})],selection:[{id:"premium-membership"}]};
test("compact listing feed incl. positive stock removes curated by both checks, sold, duplicates and extra data",()=>{
 const feed=compactCatalogue(manifest);
 assert.equal(feed.version,1);
 assert.deepEqual(feed.items.map(i=>i.id),["valid"]);
 assert.deepEqual(feed.selection,[]);
 assert.equal(feed.items[0].description,undefined);
 assert.deepEqual(compactCatalogue(null).items,[]);
 assert.deepEqual(compactCatalogue({items:{invalid:true}}).items,[]);
});
const html=`<!doctype html><html lang="en"><head><title>guide</title><link rel="canonical" href="https://cookandcollect.eu/en/guides/le-creuset-dating-guide.html">
<link rel="alternate" hreflang="fr" href="https://cookandcollect.eu/fr/guides/le-creuset-dating-guide.html">
<script type="application/ld+json">{"@type":"Article"}</script></head><body><main><article class="guide">
<h1>Guide</h1><p class="guide-intro">Keep me</p><p class="guide-shop-links" data-dating-quick-links>Old shop CTA</p>
<section class="guide-section" id="dating-step-2"><p>Details</p></section>
<section class="guide-section" id="dating-step-6"><p>Details</p></section>
<p class="guide-cta"><a href="../curatedselection">Legacy</a></p>
<section class="guide-section guide-shop" aria-labelledby="guide-shop-heading"><h2 id="guide-shop-heading">Keep</h2>Legacy cards</section>
</article></main></body></html>`;
test("release shell preserves SEO and no-script CTA with no baked-in product cards or noindex",()=>{
 const out=releaseShell(html,"en");
 for(const re of [/<title>.*?<\/title>/,/<link rel="canonical"[^>]+>/,/<link rel="alternate"[^>]+>/,/<script type="application\/ld\+json">.*?<\/script>/,/<h1>.*?<\/h1>/,/<p class="guide-intro">.*?<\/p>/])assert.equal(out.match(re)?.[0],html.match(re)?.[0]);
 assert.equal((out.match(/data-cc-cro-mount=/g)||[]).length,5);
 assert.match(out,/data-cc-cro-fallback href="\//);
 assert.match(out,/data-cc-cro-mount="lead"><\/template>\s*<p class="guide-intro">/);
 assert.match(out,/le-creuset-dating-guide.html/);
 assert.doesNotMatch(out,/noindex|cc-cro-demo|Legacy cards|Legacy<|data-cc-cro-slot|\/selection\//);
 assert.throws(()=>releaseShell(html,"fr"),/Unexpected production guide/);
});
test("generated browser bundle is dependency-free and feed matches the build contract",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"cc-cro-bundle-"));
 try{
  for(const name of ["scripts/commerce/internal-ads.cjs","scripts/commerce/internal-ads-view.cjs","scripts/commerce/internal-ads-browser-pilot.js","js/internal-ads.js"]){
   fs.mkdirSync(path.join(root,path.dirname(name)),{recursive:true});fs.copyFileSync(path.join(__dirname,"..",name),path.join(root,name));
  }
  fs.writeFileSync(path.join(root,"manifest.json"),JSON.stringify(manifest));writeAssets(root);
  const feed=JSON.parse(fs.readFileSync(path.join(root,"internal-ads-catalogue.json"),"utf8"));
  assert.deepEqual(feed,compactCatalogue(manifest));
  const bundle=fs.readFileSync(path.join(root,"js/cc-cro-dating-pilot.js"),"utf8");
  assert.doesNotThrow(()=>vm.runInNewContext(bundle,{document:{querySelector:()=>null}}));
  assert.ok(Buffer.byteLength(bundle)<21_000);
  removeAssets(root);
  assert.ok(!fs.existsSync(path.join(root,"internal-ads-catalogue.json")));
  assert.ok(!fs.existsSync(path.join(root,"js/cc-cro-dating-pilot.js")));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
