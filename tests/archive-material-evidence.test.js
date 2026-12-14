"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),test=require("node:test");
const {selectMaterialEvidence,renderMaterialEvidence}=require("../scripts/pseo/archive-release/material-evidence-links.cjs");
const root=path.join(__dirname,".."),archive=path.join(root,"archive");
const owner="archive-baking-serving-dishes";
const slugs=["baking-dish-round-98d35c86a8","le-creuset-baking-dish-listed-ref-18-round-orange-concentric-u-469444550a"];
const pins=require("../archive/public-photo-release.json").objects;
const theme={id:owner,landing:{route:"reference-archive-baking-serving-dishes.html"},objects:slugs.map(slug=>JSON.parse(fs.readFileSync(path.join(archive,slug,"info.json"))))};
test("archive material evidence derives only from both valid public archive records",()=>{
 const approved=selectMaterialEvidence(archive,[theme],pins,new Map());
 assert.deepEqual(approved.map(x=>x.slug),slugs);
 assert.deepEqual(selectMaterialEvidence(archive,[theme],{},new Map()),[]);
 assert.deepEqual(selectMaterialEvidence(archive,[theme],{...pins,[slugs[0]]:{record_sha256:"0".repeat(64)}},new Map()),[]);
 assert.deepEqual(selectMaterialEvidence(archive,[theme],pins,new Map([[slugs[0],{}]])),[]);
 assert.deepEqual(selectMaterialEvidence(archive,[{...theme,objects:theme.objects.slice(0,1)}],pins,new Map()),[]);
 assert.equal(renderMaterialEvidence("archive-cocottes",approved,"en",x=>x),"");
 assert.equal(renderMaterialEvidence(owner,[],"fr",x=>x),"");
});
test("both real built owner pages get exactly two archive links and preserve legacy sections",()=>{
 for (const locale of ["fr","en"]) {
   const rel="/"+locale+"/archive/reference-"+owner+".html";
   const h=fs.readFileSync(path.join(root,rel.slice(1)),"utf8");
   assert.ok(h.includes('rel="canonical" href="https://cookandcollect.eu'+rel+'"'));
   assert.equal(h.split('id="cc-material-evidence"').length,2);
   const block=h.split('id="cc-material-evidence"')[1].split("</section>")[0];
   assert.deepEqual([...block.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),slugs.map(s=>s+".html"));
   assert.match(block,locale==="fr"?/non disponibles à la vente/:/not for sale/);
   assert.doesNotMatch(block,/<script|<img|href="\.\.\/collection/);
   for(const anchor of ["cc-terrine-lid-rim-compare","cc-baking-compare"])assert.equal(h.split('id="'+anchor+'"').length,2);
   assert.ok(fs.readFileSync(path.join(root,"sitemap-archive.xml"),"utf8").includes("<loc>https://cookandcollect.eu"+rel+"</loc>"));
 }
});
