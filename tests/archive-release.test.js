"use strict";
const path=require("node:path"),fs=require("node:fs"),os=require("node:os"),assert=require("node:assert/strict"),{test}=require("node:test");
const {build,prepare,save,knownCanon}=require("../scripts/pseo/archive-release/build.cjs");
const policy=require("../scripts/pseo/archive-release/release-policy.json");
const root=path.resolve(__dirname,".."), read=p=>fs.readFileSync(path.join(root,p),"utf8");
if(policy.approvedRoutes.length){require("./support/archive-release-active.cjs").register({root,read,policy});}
else {
const review=build(root,{mode:"verify"}), preview=build(root,{mode:"preview"});
const rendered=review.manifest.rows.filter(r=>r.selected), releases=rendered.filter(x=>x.mode==="new");
const A="https://cookandcollect.eu";
test("normal deployment allowlist empty, current outputs unaffected",()=>{
 assert.deepEqual(policy.approvedRoutes,[]);
 const r=build(root);
 assert.equal(r.artifacts.size,0);
 assert.equal(r.manifest.rows.filter(z=>z.selected).length,0);
 for(const x of releases)assert(!read("/sitemap.xml").includes(A+x.route));
});
test("verify emits 9 original owner additions and 3 eligible new routes",()=>{
 assert.equal(rendered.filter(r=>r.mode==="module").length,9);
 assert.deepEqual(releases.map(x=>x.locale).sort(),["de","fr","it"]);
 assert.equal(review.manifest.rows.filter(x=>x.state==="review-only").length,2);
 assert.equal(review.artifacts.size,15);
});
test("verifiable production canonical + sitemap; no live hreflang emitted for non-eligible peers",()=>{
 for(const r of releases){
  const html=review.artifacts.get(r.route);
  assert.deepEqual(knownCanon(html),[A+r.route]);assert(!/name="robots"/i.test(html));
  assert.equal((review.artifacts.get("/sitemap.xml").match(new RegExp(r.route.replace(".","\\."),"g"))??[]).length,1);
 }
 const de=releases.find(x=>x.locale==="de"),it=releases.find(x=>x.locale==="it");
 for(const [a,b] of [[de,it],[it,de]]){
   const h=review.artifacts.get(a.route);
   assert(h.includes('hreflang="'+b.locale+'" href="'+A+b.route+'"'));
   assert(h.includes('hreflang="'+a.locale+'" href="'+A+a.route+'"'));
   assert(!h.includes('hreflang="pt"')&&!h.includes('hreflang="es"'));
 }
});
test("modules preserve all bytes around insertion and keep original canonical",()=>{
 for(const r of rendered.filter(x=>x.mode==="module")){
  const before=read(r.route), after=review.artifacts.get(r.route);
  assert.deepEqual(knownCanon(after),knownCanon(before));
  const moduleIndex=after.indexOf('<section class="guide-section" id="cc-archive-'+r.intentId+'"');
  assert(moduleIndex>=0,r.route);assert.equal(before.slice(0,moduleIndex),after.slice(0,moduleIndex));
  assert(after.endsWith(before.slice(moduleIndex)),r.route);
  assert(!after.includes("Archive SEO draft"));
 }
});
test("preview includes 5 candidates as noindex and cannot touch sitemap or real indexes",()=>{
 assert.equal(preview.manifest.rows.filter(r=>r.mode==="new"&&r.selected).length,5);
 assert.equal(preview.artifacts.size,14);
 assert(!preview.artifacts.has("/sitemap.xml"));
 assert(!preview.artifacts.has("/en/guides/index.html"));
 for(const h of preview.artifacts.values())assert.match(h,/robots" content="noindex,nofollow/);
});
test("no archive offer or raw-order/photo references",()=>{
 for(const p of releases){
  const h=review.artifacts.get(p.route);
  assert.doesNotMatch(h,/schema\.org\/Offer|catawiki\.com|127\.0\.0\.1|file:\/\//i);
  assert.doesNotMatch(h,/data-cc-stock="available"/);
 }
 const nomar=review.artifacts.get(releases.find(x=>x.locale==="fr").route);
 assert.match(nomar,/pas à vendre/);
});
test("emitted aliases and publishing unknown/deferred routes fail closed",()=>{
 const settings=route=>({...policy,approvedRoutes:[route]});
 assert.throws(()=>prepare(root,{settings:settings("/not-real")}),/Unknown/);
 assert.throws(()=>prepare(root,{settings:settings(preview.manifest.rows.find(x=>x.locale==="pt").route)}),/fails current policy/);
 const shortRoot=fs.mkdtempSync(path.join(os.tmpdir(),"cc-archive-alias-"));
 try {
   // Copy only the exact existing footprints read by the adapter.
   const links=review.manifest.rows.flatMap(r=>[r.route,...r.related]).filter(p=>fs.existsSync(path.join(root,p)));
   for(const p of new Set(["/sitemap.xml","/sitemap-archive.xml",...links])){
    const f=path.join(shortRoot,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.copyFileSync(path.join(root,p),f);
   }
   const a=releases.find(x=>x.locale==="fr");fs.writeFileSync(path.join(shortRoot,"_redirects"),a.route.replace(/\.html$/,"")+" /fr/guides/ 301\n");
   const check=prepare(shortRoot,{mode:"verify"}).roster.find(x=>x.route===a.route);
   assert(check.reasons.includes("ROUTE_OCCUPIED_OR_ALIAS"));
 }finally{fs.rmSync(shortRoot,{recursive:true,force:true});}
});
test("stage packaging excludes private sources and rejects stale verify output",()=>{
 const {stage}=require("../scripts/pseo/archive-release/stage-pages.cjs");
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),"cc-archive-stage-"));
 const scene=path.join(temp,"site"), off=path.join(temp,"off"), activated=path.join(temp,"approved"), rejected=path.join(temp,"rejected");
 try{
  const fixtures={
   "/index.html":"old home",
   "/sitemap.xml":"<urlset><url><loc>"+A+"/</loc></url></urlset>",
   "/scripts/pseo/archive-release/reviewed-projection.json":"archive aggregate",
   "/fr/guides/index.html":"<main>guide listing</main>",
   "/selection/mock/info.json":"product source",
   "/selection/mock/cover.jpg":"public image"
  };
  for(const [p,html] of Object.entries(fixtures)){
    const f=path.join(scene,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,html);
  }
  assert.equal(stage(scene,off),4);
  assert(!fs.existsSync(path.join(off,"scripts")));assert(fs.existsSync(path.join(off,"selection/mock/cover.jpg")));
  const r=releases.find(x=>x.locale==="fr"),h=review.artifacts.get(r.route),target=path.join(scene,r.route);
  fs.writeFileSync(target,h);
  assert.throws(()=>stage(scene,rejected),/Unapproved archive guide would enter Pages/);
  assert(!fs.existsSync(rejected));
  fs.writeFileSync(path.join(scene,"sitemap.xml"),"<urlset><url><loc>"+A+r.route+"</loc></url></urlset>");
  assert.equal(stage(scene,activated,{...policy,approvedRoutes:[r.route]}),5);
  assert(fs.existsSync(path.join(activated,r.route)));
  // A fresh rollback build copies no managed route; nothing from the approved staging folder is copied.
  fs.unlinkSync(target);
  fs.writeFileSync(path.join(scene,"sitemap.xml"),fixtures["/sitemap.xml"]);
  const rollback=path.join(temp,"rollback");assert.equal(stage(scene,rollback),4);
  assert(!fs.existsSync(path.join(rollback,r.route)));
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
test("private verification output is deterministic; it does not mark its routes approved",()=>{
 const next=build(root,{mode:"verify"});
 assert.deepEqual(next.manifest,review.manifest);
 assert.deepEqual([...next.artifacts],[...review.artifacts]);
});

}
