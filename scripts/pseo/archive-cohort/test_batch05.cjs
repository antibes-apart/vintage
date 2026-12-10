"use strict";
const path=require("node:path"),fs=require("node:fs"),test=require("node:test"),assert=require("node:assert/strict");
const E=require(process.env.CC_PREVIEW_RUNNER??(fs.existsSync(path.resolve(__dirname,"../archive-preview/run-private-preview.cjs"))?path.resolve(__dirname,"../archive-preview/run-private-preview.cjs"):"../../batch04/src/run-private-preview.cjs"));
const base=path.resolve(__dirname,"..","..");
const read=p=>JSON.parse(fs.readFileSync(path.resolve(base,p),"utf8"));
const input=read(process.env.CC_COHORT_INPUT??"batch05/private/preview-optimized-input.json");
const engine=process.env.CC_VINTAGE_ENGINE??path.join(base,"batch04/private/main-engine/engine.cjs");
const orig=read(process.env.CC_BASELINE_MANIFEST??"batch04/private/pseo-preview-Z2qYhE/preview-manifest.json");
const result=E.compile(engine,input),m=result.manifest;
test("11 route candidates, six French additions preserve existing ownership",()=>{
 const old=new Set(orig.archiveRoutes.map(r=>r.route));assert.equal(old.size,5);
 assert.equal(m.archiveRoutes.length,11);assert.deepEqual(m.productionWrites,[]);
 const added=m.archiveRoutes.filter(r=>!old.has(r.route));assert.equal(added.length,6);
 assert.ok(added.every(x=>x.mode==="reuse"&&x.route.startsWith("/fr/")&&x.sitemapEligibility==="preserve-existing-entry"));
 assert.equal(m.archiveRoutes.filter(x=>x.mode==="new").length,2);
 assert.ok(added.some(x=>x.canonicalPath.includes("/fr/archive/cousances-set-")));
 assert.equal(added.filter(x=>x.archiveAdmission.basis==="first-party-anchor-only").length,2);
 assert.equal(new Set(m.archiveRoutes.map(r=>r.canonicalPath)).size,11);
 assert.ok(result.files.every(f=>f.html.includes('content="noindex,nofollow"')&&!/https?:\/\/[^"\s]*catawiki/i.test(f.html)));
});
test("copper addition cannot dilute the supplied lining comparison or gain offer status",()=>{
 const scoped=input.payload.families.find(x=>x.id==="lining-module");
 assert.equal(input.payload.objects.filter(o=>scoped.requiredEntityIds.every(id=>o.entityIds.includes(id))).length,2);
 const before=m.archiveRoutes.map(r=>r.canonicalPath),cloned=structuredClone(input);
 assert.equal(cloned.payload.objects.filter(o=>o.state==="available").length,0);
 assert.deepEqual(E.compile(engine,cloned).manifest.archiveRoutes.map(r=>r.canonicalPath),before);
 assert.ok(!result.files.some(f=>f.html.includes('data-state="available"')));
});
