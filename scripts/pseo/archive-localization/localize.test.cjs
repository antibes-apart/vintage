"use strict";
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {test}=require('node:test');
const {plan,compile}=require('./localize.cjs');
const source=require(process.env.CC_LOCALE_CHECKPOINT),engine=require(process.env.CC_ENGINE),{getDestination}=require(process.env.CC_MEDIA);
const assets=process.env.CC_ASSETS, BASE="https://cookandcollect.eu";
const result=compile(engine,source,getDestination);
test('seven locales, seven priority countries and international English',()=>{
 assert.deepEqual([...new Set(result.manifest.routes.map(x=>x.locale))].sort(),['de','en','es','fr','it','nl','pt']);
 assert.deepEqual([...new Set(result.manifest.localized.flatMap(x=>x.countries))].sort(),['BE','DE','ES','FR','INTL','IT','NL','PT']);
 assert.equal(result.manifest.localized.filter(j=>j.mode==="reuse").length,3);
});
test('all output noindex; no change to sitemap, guide index, or production',()=>{
 for(const r of result.files){
   assert.match(r.html,/name="robots" content="noindex,nofollow"/);
   assert.equal(crypto.createHash('sha256').update(r.html).digest('hex'),r.sha256);
   assert.doesNotMatch(r.html,/<link rel="alternate"|application\/ld\+json/);
 }
 for(const field of ['productionWrites','productionSitemapRoutes','productionGuideIndexRoutes'])assert.deepEqual(result.manifest[field],[]);
 for(const r of result.manifest.localized)assert.equal(r.emitLiveAlternates,false);
});
test('observations retain correct stamp association; real assets are local',()=>{
 for(const r of result.files.filter(r=>!r.path.includes('/nl/'))){
  assert.equal((r.html.match(/Guy Degrenne/g)||[]).length,1);
  assert.match(r.html,/<h3>Taittinger<\/h3>(?:(?!<\/article>)[\s\S])*Guy Degrenne/);
  const images=[...r.html.matchAll(/<img src="([^"]+)"/g)];
  assert.equal(images.length,3);
  for(const [,link] of images)assert.ok(fs.existsSync(path.join(assets,path.normalize(path.join(path.dirname(r.path),link)).slice('assets/'.length))));
 }
});
test('preview source paths and CTA stay in public whitelist; canonical reused only for existing owners',()=>{
 const occ=new Set(source.occupied);
 for(const r of result.files){
  const m=result.manifest.localized.find(x=>'pages'+x.route===r.path);
  assert.equal(r.html.includes('rel="canonical"'),m.mode==="reuse");
  for(const [,p] of r.html.matchAll(/href="https:\/\/cookandcollect\.eu([^"]+)"/g))assert.ok(occ.has(p));
 }
});
test('missing same-topic support withdraws all localized variants without dropping Dutch',()=>{
 let input=structuredClone(source);input.payload.archiveSupport['champagne-house-module']={};
 assert.deepEqual(plan(input).map(x=>x.page.locale),["nl"]);
});
test('occupied new path fails closed',()=>{
 let input=structuredClone(source);input.occupied.push('/de/guides/champagnerkuehler-vintage-stempel.html');
 assert.throws(()=>plan(input),/Unverified locale path/);
});
test('cached stock requires verification, fresh timestamp and confirmed purchasability',()=>{
 const input=structuredClone(source),o=input.payload.objects.find(x=>x.id==="champagne-veuve"),now=Date.parse('2026-12-10T19:00:00Z');
 o.state='available';
 Object.assign(input.policy.routes[o.sourcePath],{verifiedStock:true,checkedAt:new Date(now).toISOString(),state:'available',purchasable:true,reservationState:'none'});
 const status=(ts)=>plan(input,getDestination,ts).find(x=>x.page.locale==='fr').items.find(x=>x.house==='Veuve Clicquot').state;
 assert.equal(status(now),'available');assert.equal(status(now+3600_000),'unknown');
 input.policy.routes[o.sourcePath].reservationState='pending';assert.equal(status(now),'unknown');
});
