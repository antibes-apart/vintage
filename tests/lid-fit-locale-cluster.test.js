'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const engine=require('../scripts/pseo/localized-evidence-guides.cjs');
const root=path.resolve(__dirname,'..'), host='https://cookandcollect.eu';
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('only equivalent Dutch and German lid fit owners are reciprocal and self canonical',()=>{
 const settings=engine.registered(), [de,nl]=settings.filter(x=>x.workflow==='lid-fit');
 assert.deepEqual(engine.alternatesFor(nl.route),{de:de.route,nl:nl.route});
 assert.deepEqual(engine.alternatesFor(de.route),{de:de.route,nl:nl.route});
 assert.deepEqual(engine.alternatesFor('/nl/guides/vintage-le-creuset-braadpan-markeringen.html'),{});
 for(const g of [de,nl]){
  const h=read(g.route);
  assert.ok(h.includes(`<link rel="canonical" href="${host+g.route}">`));
  assert.deepEqual([...h.matchAll(/rel="alternate" hreflang="(.*?)" href="(.*?)"/g)].map(([,lang,url])=>[lang,url]),[['de',host+de.route],['nl',host+nl.route]]);
  assert.equal(read('sitemap.xml').split(`<loc>${host+g.route}</loc>`).length,2);
  assert.ok(!read('sitemap-archive.xml').includes(g.route));
  assert.doesNotMatch(h,/noindex|\b[0-9]+\s*cm|€|data-item-id=|\/collection\/[^"<]+\.html/);
 }
 const evidence=engine.evidence(root,nl);
 assert.deepEqual(evidence.map(x=>x.views.map(v=>v.src)),engine.evidence(root,de).map(x=>x.views.map(v=>v.src)));
 assert.ok(evidence.flatMap(x=>x.views).every(v=>v.alt===Object.values(nl.viewAlt).find(a=>a===v.alt)));
 assert.match(read(nl.route),/geen garantie/);
 assert.match(read(nl.route),/Nederland of België.*verzendofferte/);
 assert.match(read(nl.route),/bericht aan de verkoper/i);
 for(const make of [
  copy=>copy.pop(),
  copy=>copy[1].cases[1].views.reverse(),
  copy=>delete copy[1].viewAlt['DE-C7'],
  copy=>copy[1].slug='different-intent'
 ]){
  const copy=structuredClone([de,nl]); make(copy);
  assert.throws(()=>engine.registered(copy),/Lid-fit alternate owners|Missing Dutch/);
 }
});

test('both dating guides lead directly to existing public primary-source citations',()=>{
 for(const lang of ['en','fr']){
  const h=read(`/${lang}/guides/le-creuset-dating-guide.html`);
  assert.match(h,/data-dating-sources><a href="#guide-refs"/);
  assert.equal((h.match(/id="guide-refs"/g)||[]).length,1);
  assert.match(h.slice(h.indexOf('id="guide-refs"')),/lecreuset\.ca\/en_CA\/blog\/archive-series-round-dutch-oven\.html/);
  assert.match(h.slice(h.indexOf('id="guide-refs"')),/centrepompidou\.fr\/fr\/ressources\/oeuvre\//);
  assert.match(h,/id="dating-period-citations"/);
  assert.match(h,/www\.industriemuseum\.be\/nl\/collectie-item\/reclame-voor-kookpotten-van-het-merk-le-creuset/);
  assert.match(h,/1959[^<]*\(RE00001\)/);
  assert.match(h,/1985[^<]*\(RE00032\)/);

 }
});

test('Dutch measuring guide points to the existing Doufeu photo guidance without making it an alternate',()=>{
 const lid='/nl/guides/vervangend-deksel-gietijzeren-braadpan-opmeten.html';
 const doufeu='/nl/guides/cousances-doufeu.html';
 const h=read(lid), d=read(doufeu);
 assert.equal(h.split('href="'+doufeu+'"').length,2);
 assert.match(h,/Heb je een Doufeu-deksel\? Bekijk de verdieping, ribben en markeringen op de foto/);
 assert.ok(d.includes('<link rel="canonical" href="'+host+doufeu+'">'));
 assert.match(d,/<html lang="nl">/);
 assert.doesNotMatch(d,/rel="alternate"|noindex/);
 const hrefs=[...d.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map(m=>new URL(m[1],host+doufeu).pathname);
 assert.ok(hrefs.includes(lid));
 assert.equal(read('sitemap.xml').split('<loc>'+host+doufeu+'</loc>').length,2);
 assert.equal(read('sitemap.xml').split('<loc>'+host+lid+'</loc>').length,2);
 assert.doesNotMatch(read('/de/guides/gusseisenbraeter-ersatzdeckel-richtig-messen.html'),/cousances-doufeu\.html/);
});
