'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const root=path.join(__dirname,'..');
const mod=require('../scripts/pseo/archive-release/grill-tostador-period.cjs');
const data=require('../scripts/pseo/archive-release/grill-tostador-period.json');
const book=require('../scripts/pseo/archive-release/history/evidence.json');
const history=require('../scripts/pseo/archive-release/history/load.cjs');
const sourceDir=path.join(root,'archive');
const records=data.records.map(r=>require('../archive/'+r.specimen+'/info.json'));
const ctx={sourceDir,outRoot:root,records,pins:require('../archive/public-photo-release.json').objects,linked:new Set(),themes:[{id:mod.owner,landing:{route:mod.route},objects:records}]};
const read=(lang,file)=>fs.readFileSync(path.join(root,lang,file),'utf8');
test('Tostador comparisons require four exact canonical records, six reviewed owner photos and pinned document-only claims',()=>{
 const selected=mod.select(ctx);assert.equal(selected.selected.length,4);assert.equal(selected.sources.length,4);
 assert.equal(selected.selected.flatMap(x=>x.photos).length,6);
 const drift=structuredClone(data);drift.records[0].assets[0].full.sha256='f'.repeat(64);assert.equal(mod.select(ctx,drift),null);
 const blob=structuredClone(data);blob.records[0].assets[0].reviewedGitBlob='f'.repeat(40);assert.equal(mod.select(ctx,blob),null);
 assert.equal(mod.select({...ctx,linked:new Set([records[0].slug])}),null);
 const revoked=structuredClone(book);revoked.claims.find(x=>x.id==='tostador-hg-1964-claim').reviewed=false;assert.equal(mod.select(ctx,data,revoked),null);
 const changed=structuredClone(book);changed.claims.find(x=>x.id==='tostador-hg-1964-claim').text+=' Attribution modifiée.';assert.equal(mod.select(ctx,data,changed),null);
 const badScope=structuredClone(book);badScope.claims.find(x=>x.id==='tostador-hg-1964-claim').scope='specimen-only';assert.throws(()=>history.load(badScope),/invalid claim provenance/);
 const badPage=structuredClone(book);badPage.pages.find(x=>x.id==='tostador-hg-1964-page').type='museum-object';assert.throws(()=>history.load(badPage),/description claim requires period source/);
});
for(const lang of ['en','fr'])test(lang+' historical grill family comparison keeps existing canonicals and reciprocal evidence links',()=>{
 const page=read(lang,'archive/'+mod.route);
 const block=page.match(/<section[^>]*id="cc-grill-tostador-period"[\s\S]*?<\/section>/)?.[0];
 assert.ok(block);assert.equal((block.match(/data-tostador-comparator=/g)||[]).length,4);
 assert.equal((block.match(/<img /g)||[]).length,6);
 assert.match(block,/1962/);assert.match(block,/1963/);assert.match(block,/1964/);assert.match(block,/11 × 9/);
 assert.match(block,lang==='en'?/None of these four pictured objects is established/:/Aucun des quatre objets photographiés n’est établi/);
 assert.match(block,/HG-1964-04\.pdf#page=28/);
 assert.doesNotMatch(block,/"@type"\s*:\s*"Offer"|\/collection\//);
 assert.ok(page.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/archive/'+mod.route+'"'));
 for(const r of records){const specimen=read(lang,'archive/'+r.slug+'.html');assert.match(specimen,/archive-not-for-sale/);assert.ok(specimen.includes('href="'+mod.route+'#'+mod.anchor+'"'));}
});
test('Existing French 1959 historical canonical extends document-only chronology without manufacturing assertion',()=>{
 const html=read('fr','guides/publicite-le-creuset-1959-tostador-arlequin-dou-feu.html');
 assert.match(html,/1962–1964/);assert.match(html,/1962.*1963.*1964/s);
 assert.match(html,/ni le premier lancement mondial, ni la date d’un exemplaire conservé/);
 assert.match(html,/1962-11-15\.pdf#page=24/);assert.match(html,/1963-08-08\.pdf#page=16/);assert.match(html,/HG-1964-04\.pdf#page=28/);
});
