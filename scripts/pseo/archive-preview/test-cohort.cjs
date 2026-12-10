"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");const fs=require("node:fs");const path=require("node:path");
const {compile}=require("./run-private-preview.cjs");
const defaultSite=path.join(__dirname,"../../../scripts/pseo/engine.cjs");
const engine=process.env.CC_VINTAGE_ENGINE??defaultSite;
const get=()=>JSON.parse(fs.readFileSync(process.env.CC_PREVIEW_INPUT,"utf8"));
const paths=r=>new Map(r.files.map(x=>[x.path,x]));
const skip=!process.env.CC_PREVIEW_INPUT;
test("real cohort: five drafts, grouped families and owners protected", {skip},()=>{
 const d=get(),r=compile(engine,d); const routes=r.manifest.archiveRoutes;
 assert.equal(routes.length,5);assert.equal(new Set(routes.map(a=>a.canonicalPath)).size,5);
 assert.equal(routes.filter(x=>x.mode==="new").length,2);assert.equal(routes.filter(x=>x.mode==="reuse").length,3);
 assert.deepEqual(r.manifest.productionSitemapRoutes,[]);assert.deepEqual(r.manifest.productionWrites,[]);
 const fs=paths(r);
 assert.match(fs.get("pages/fr/guides/cocotte-nomar-identification.html").html,/Nomar.*identification/);
 const archive=routes.find(a=>a.route.includes("/archive-fiche-"));
 assert.match(archive.canonicalPath,/^\/fr\/archive\//);
 assert.equal(archive.sitemapEligibility,"preserve-existing-entry");
 for (const f of fs.values()){
  assert.match(f.html,/noindex,nofollow/);
  assert.doesNotMatch(f.html,/catawiki\.com|offers|"@type":"Product"|[€£]/i);
  assert.doesNotMatch(f.html,/href="javascript:|href="\/workspace/);
 }
 assert.match(fs.get("pages"+archive.route).html,/n’est pas à vendre/);
});
test("real archive row alone adds a new object reference without changing family config or existing canonical",{skip},()=>{
 const a=get(),b=structuredClone(a); const before=compile(engine,a);
 const p="/fr/archive/cousances-oval-black-cast-iron-cocotte-with-bridge-handle-9a2f28.html";
 assert(a.occupied.includes(p));
 b.payload.objects.push({id:"cousances-archive-oval",label:"Cocotte noire ovale Cousances",entityIds:["archive-pilot","oval"],sourcePath:p,state:"archive",photos:[],
  observations:[{label:"Forme",value:"Cocotte ovale en fonte noire avec poignée de couvercle en arceau, documentée dans l’archive.",sourcePath:p}]});
 b.policy.routes[p]={kind:"archive",ownerId:"cousances-archive-oval",verified:true};
 assert.deepEqual(b.payload.families,a.payload.families);
 const after=compile(engine,b), by=paths(after);
 assert.equal(after.files.length,before.files.length+1);
 assert(after.manifest.archiveRoutes.some(a=>a.canonicalPath===p&&a.mode==="reuse"));
 for(const f of before.files){
  const route=after.manifest.archiveRoutes.find(a=>f.path==="pages"+a.route);
  assert.equal(route.canonicalPath,before.manifest.archiveRoutes.find(a=>a.route===route.route).canonicalPath);
  if(!f.path.includes('nomar')&&!f.path.includes('fontignac'))assert.equal(f.sha256,by.get(f.path).sha256);
 }
});
test("real data correction and ordering regenerate output, do not change unrelated families",{skip},()=>{
 const a=get(),b=structuredClone(a),r=compile(engine,a);
 b.payload.entities.reverse();b.payload.objects.reverse();b.payload.families.reverse();
 assert.deepEqual(compile(engine,b),r);
 b.payload.objects.find(x=>x.id==="fontignac-oval-cream").observations[0].value+=" Vérifier la pièce elle-même.";
 const ch=paths(compile(engine,b));
 assert.deepEqual(r.files.filter(f=>f.sha256!==ch.get(f.path).sha256).map(f=>f.path),["pages/fr/guides/cocotte-fontignac-identification.html"]);
});
test("existing owner survives zero stock and invalid private photos stay excluded",{skip},()=>{
 const a=get(),b=structuredClone(a);
 b.payload.objects=b.payload.objects.map(o=>o.state==="archive"?o:{...o,state:"sold",photos:[...o.photos,{path:"https://private.example/catawiki-photo.jpg",purpose:"mark",alt:"private"}]});
 const before=compile(engine,a), after=compile(engine,b);
 assert.deepEqual(before.manifest.archiveRoutes.map(x=>x.canonicalPath),after.manifest.archiveRoutes.map(x=>x.canonicalPath));
 assert(after.manifest.archiveRoutes.every(x=>x.keepPublicPathAtZeroStock));
 assert(after.files.every(x=>!x.html.includes("private.example")));
});
test("normalized archive coverage controls real Nomar candidate, with explicit Fontignac fallback",{skip},()=>{
 const a=get(),b=structuredClone(a);
 const baseline=compile(engine,a).manifest.archiveRoutes;
 const x=baseline.find(r=>r.route.endsWith("cocotte-nomar-identification.html"));
 assert(x.archiveAdmission.lots>=1);
 assert.equal(x.archiveAdmission.basis,"normalized-archive-support");
 assert.equal(baseline.find(r=>r.route.endsWith("cocotte-fontignac-identification.html")).archiveAdmission.basis,"first-party-anchor-only");
 b.payload.archiveSupport["identify-cast-iron"].nomar=0;
 const noArchive=compile(engine,b);
 assert(!noArchive.manifest.archiveRoutes.some(r=>r.route===x.route));
 assert(noArchive.manifest.archiveRoutes.some(r=>r.route.endsWith("cocotte-fontignac-identification.html")));
 assert(noArchive.manifest.rejected.some(r=>r.errors.includes("NO_NORMALIZED_ARCHIVE_SUPPORT")));
 b.payload.archiveSupport["identify-cast-iron"].nomar=x.archiveAdmission.lots;
 assert.deepEqual(compile(engine,b).manifest.archiveRoutes,baseline);
});
