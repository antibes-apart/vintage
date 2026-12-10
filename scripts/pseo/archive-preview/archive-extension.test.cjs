"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),path=require("node:path");
const {build,projection}=require("./archive-extension.cjs");
const engine=process.env.CC_VINTAGE_ENGINE??path.resolve(__dirname,"../../../scripts/pseo/engine.cjs");
const render=({page,related})=>`<meta name="robots" content="noindex,nofollow"><h1>${page.title}</h1><p>${related.length}</p>`;
const obj=(id,e,state="archive",locale="fr")=>({id,label:id,entityIds:e,state,photos:[],
 sourcePath:"/"+locale+(state==="archive"?"/archive/":"/collection/")+id+".html",
 observations:[{label:"type",value:"fonte",sourcePath:"/"+locale+(state==="archive"?"/archive/":"/collection/")+id+".html"}]});
const owner="/fr/guides/vintage-french-champagne-buckets.html";
const slug="/fr/guides/vintage-nomar-identification.html";
const f={id:"maker-id",kind:"identification",locale:"fr",pathPrefix:"/fr/guides/vintage",pathSuffix:"-identification",entityKind:"maker",requiredEntityIds:["cast-iron"],minObjects:1,title:"{entity} vintage : identification",description:"Comparez {count} exemples."};
const archive={id:"docs",kind:"archive-object",locale:"fr",pathPrefix:"/fr/guides/preview-object",requiredEntityIds:["nomar"]};
const champagne={id:"champagne",kind:"attribute",locale:"fr",pathPrefix:"/fr/guides/preview-champagne",ownerPath:owner,requiredEntityIds:["champagne"]};
function payload(){return {version:"CC-ARCHIVE-PREVIEW/1",
 entities:[{id:"nomar",kind:"maker",label:"Nomar"},{id:"fontignac",kind:"maker",label:"Fontignac"},
 {id:"cast-iron",kind:"material",label:"Fonte"},{id:"champagne",kind:"type",label:"Seaux à champagne"}],
 objects:[obj("nomar-one",["nomar","cast-iron"]),obj("nomar-two",["nomar","cast-iron"],"available"),
 obj("fontignac-one",["fontignac","cast-iron"]),obj("bucket-one",["champagne"],"unverified")],
 families:[f,archive,champagne]};}
const sourceRoutes=payload().objects.map(o=>o.sourcePath);
const verified=[owner,...sourceRoutes];
test("shared engine generates derived groups, includes conservative schema and original archive canonical",()=>{
 const a=build(engine,payload(),{render,occupied:verified});
 assert.equal(a.files.length,4);
 assert.deepEqual(a.manifest.productionWrites,[]);
 assert.deepEqual(a.manifest.productionSitemapRoutes,[]);
 assert.deepEqual(a.manifest.productionGuideIndexRoutes,[]);
 const nominal=a.manifest.archiveRoutes.find(r=>r.route===slug);
 assert.equal(nominal.metadata.title,"Fonte · Nomar vintage : identification");
 assert.equal(nominal.metadata.description,"Comparez 2 exemples.");
 assert.equal(nominal.metadata.canonical,null);
 assert.equal(nominal.sitemapEligibility,"proposed-review-only");
 assert.ok(nominal.related.some(r=>r.kind==="preview"));
 assert.equal(nominal.structuredData["@graph"][0]["@type"],"CollectionPage");
 assert.doesNotMatch(JSON.stringify(nominal.structuredData),/Offer/);
 const owned=a.manifest.archiveRoutes.find(r=>r.route===owner);
 assert.equal(owned.metadata.canonical,"https://cookandcollect.eu"+owner);
 assert.equal(owned.sitemapEligibility,"preserve-existing-entry");
 const archivePage=a.manifest.archiveRoutes.find(r=>r.canonicalPath.includes("/archive/"));
 assert.equal(archivePage.canonicalPath,"/fr/archive/nomar-one.html");
 assert.doesNotMatch(archivePage.route,/\/archive\//);
 assert.equal(archivePage.sitemapEligibility,"preserve-existing-entry");
});
test("zero available inventory keeps paths stable; reordered inputs preserve outputs",()=>{
 const p=payload(),a=build(engine,p,{render,occupied:verified});
 p.objects=p.objects.reverse().map(o=>o.state==="available"?{...o,state:"sold"}:o);
 p.entities.reverse();p.families.reverse();
 const b=build(engine,p,{render,occupied:verified});
 assert.deepEqual(a.files,b.files);
 assert.deepEqual(a.manifest.archiveRoutes,b.manifest.archiveRoutes);
 assert.ok(b.manifest.archiveRoutes.every(r=>r.keepPublicPathAtZeroStock));
});
test("blocks collisions, duplicate intent, unregistered owners, external provenance and unsafe route",()=>{
 const p=payload();
 const a=build(engine,p,{render,occupied:[slug,...sourceRoutes]});
 assert.ok(a.manifest.rejected.some(x=>x.errors.includes("OWNER_NOT_IN_REVIEWED_ROUTE_REGISTRY")));
 assert.ok(a.manifest.rejected.some(x=>x.errors.includes("OCCUPIED_ROUTE")));
 p.families=[f,{...f,id:"dup",pathPrefix:"/fr/guides/copied"}];
 assert.equal(build(engine,p,{render,occupied:sourceRoutes}).files.length,0);
 assert.ok(projection(p,sourceRoutes).every(x=>x.errors.includes("DUPLICATE_INTENT_EVIDENCE")));
 p.families=[f,{...archive,id:"same",kind:"identification",entityKind:"maker",pathPrefix:f.pathPrefix,pathSuffix:f.pathSuffix}];
 assert.ok(projection(p,sourceRoutes).some(x=>x.errors.includes("ROUTE_OR_CANONICAL_COLLISION")));
 p.objects[0].observations[0].sourcePath="https://catawiki.com/illegal";
 assert.throws(()=>build(engine,p,{render}),/first-party provenance/);
 const unsafe=payload();unsafe.objects[0].observations[0].sourcePath=sourceRoutes[1];
 assert.throws(()=>build(engine,unsafe,{render,occupied:verified}),/not bound/);
 assert.throws(()=>build(engine,payload(),{render,occupied:[]}),/Source not in verified route registry/);
 const bad=payload();bad.families=[{...f,pathSuffix:"-../../overwrite"}];
 assert.throws(()=>build(engine,bad,{render}),/Unsafe route suffix/);
});
test("requires explicit noindex and refuses available archive items",()=>{
 const p=payload();
 assert.throws(()=>build(engine,p,{render:()=>"<html/>",occupied:verified}),/noindex/);
 p.objects[0].state="available";
 assert.throws(()=>build(engine,p,{render}),/Archive object cannot masquerade/);
});
