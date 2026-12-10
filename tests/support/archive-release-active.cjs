"use strict";
const path=require("node:path"),fs=require("node:fs"),os=require("node:os"),assert=require("node:assert/strict"),{test}=require("node:test");
const {knownCanon}=require("../../scripts/pseo/archive-release/build.cjs");
const {stage}=require("../../scripts/pseo/archive-release/stage-pages.cjs");
const {standalone:available,modules:allModules}=require("../../scripts/pseo/archive-release/release-input.cjs").catalog();
const modules=[...new Map([...allModules].reverse().map(x=>[x.owner,x])).values()];
const A="https://cookandcollect.eu";
function register({root,read,policy}){
 const approved=new Set(policy.approvedRoutes), newRows=available.filter(x=>approved.has(x.route));
 const sitemap=read("/sitemap.xml"), occurrences=q=>sitemap.split("<loc>"+A+q+"</loc>").length-1;
 const get=q=>path.join(root,q);
 const activeModules=modules.filter(x=>approved.has(x.owner));
 test("active release writes every approved guide exactly once, and no held guide",()=>{
  assert.equal(approved.size,policy.approvedRoutes.length);
  assert(newRows.length+activeModules.length===approved.size);
  assert(!newRows.some(x=>policy.deferredLocales.includes(x.locale)&&x.editorialReviewed!==true));
  for(const p of available){
   if(!approved.has(p.route)){
    assert.equal(occurrences(p.route),0);
    if(fs.existsSync(get(p.route)))assert(!read(p.route).includes('name="cc-archive-guide"'));
    continue;
   }
   const html=read(p.route);
   assert.deepEqual(knownCanon(html),[A+p.route]);
   assert.equal(occurrences(p.route),1);
   assert(!/name="robots"[^>]*noindex/i.test(html));
   assert(!/data-cc-stock="available"|schema\.org\/Offer|catawiki\.com/i.test(html));
   assert.match(html, /<section class="guide-references" aria-label="[^"]+"><p>[^<]+<\/p><ul>[\s\S]*?<\/ul><\/section>\s*<(?:aside|section)/, 'reference list uses the shared guide text column, separate from the collection');
   const hub=read(p.locale==="fr"?"/fr/guides/index.html":"/en/guides/index.html");
   assert(hub.includes('href="'+p.route+'"'));
  }
 });
 test("live alternates are reciprocal and only include approved siblings; FR Nomar archive links are non-sale",()=>{
  for(const q of newRows){
   const h=read(q.route), peers=q.cluster?newRows.filter(x=>x.cluster===q.cluster):[];
   const match=[...h.matchAll(/<link rel="alternate" hreflang="([a-z-]+)" href="([^"]+)">/g)];
   if(peers.length<2)assert.equal(match.length,0);
   else assert.deepEqual(match.map(m=>[m[1],m[2]]).sort(),peers.map(p=>[p.locale,A+p.route]).sort());
   if(q.admissionKey==="nomar")assert.match(h,/data-cc-stock="archive"[\s\S]*pas à vendre/);
  }
 });
 test("approved modules keep their previous canonical, and have one insertion; unapproved owners have none",()=>{
  for(const a of modules){
   const h=read(a.owner);
   assert.deepEqual(knownCanon(h),[A+a.owner]);
   assert.equal(h.split('id="cc-archive-'+a.id+'"').length-1,Number(approved.has(a.owner)));
  }
 });
 test("actual active Pages artifact contains all approved paths but no code, drafts or private evidence files",()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"cc-active-pages-")), dest=path.join(tmp,"www");
  try{
   assert(stage(root,dest)>0);
   for(const a of approved)assert(fs.existsSync(path.join(dest,a)),a);
   for(const a of available.filter(v=>!approved.has(v.route)))assert(!fs.existsSync(path.join(dest,a.route)));
   for(const p of ["scripts","tests","archive","docs","templates"])assert(!fs.existsSync(path.join(dest,p)),p);
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
 });
}
module.exports={register};
