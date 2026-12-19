'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const atlas=require('../scripts/pseo/archive-release/archive-anatomy.cjs');
const profiles=require('../scripts/pseo/archive-release/archive-anatomy-profiles.json');
const pins=require('../archive/public-photo-release.json').objects;
const compare=(f,tests)=>tests.forEach(s=>assert.ok(f.includes(s),s));
const read=f=>fs.readFileSync(f,'utf8');
const scopes=Object.keys(profiles), slugRows=m=>m.profiles.flatMap(p=>p.specimens);
const records=[...new Set(Object.values(profiles).flatMap(m=>slugRows(m).map(r=>r.specimen)))]
 .map(s=>require('../archive/'+s+'/info.json'));
const make=()=>({
 records, pins:structuredClone(pins), linked:new Set(), sourceDir:path.resolve('archive'), outRoot:path.resolve('.'),
 themes:scopes.map(id=>({id,landing:{route:'reference-'+id+'.html'},objects:records.filter(r=>slugRows(profiles[id]).some(x=>x.specimen===r.slug))}))
});

test('photo anatomy preserves 14 prior observations and adds two typed pan observations',()=>{
 const s=atlas.select(make());assert.equal(s.size,3);
 const prior=[...s].filter(([owner])=>owner!=='archive-frying-pans').flatMap(([,ps])=>ps.flatMap(p=>p.cards));
 assert.equal(prior.length,14);assert.equal(new Set(prior.map(s=>s.specimen)).size,12);
 const cards=[...s.values()].flatMap(ps=>ps.flatMap(p=>p.cards));
 assert.equal(cards.length,16);assert.equal(new Set(cards.map(s=>s.specimen)).size,14);
 assert.equal(new Set(cards.map(s=>s.image)).size,16);
 for(const l of ['fr','en'])for(const [id,m] of Object.entries(profiles)){
   const route='reference-'+id+'.html',base=l+'/archive/',hub=read(base+route);
   for(const g of m.profiles)for(const e of g.specimens){
     const key='cc-photo-'+g.id+'-'+e.feature;
     const page=read(base+e.specimen+'.html');
     compare(hub,['id="'+key+'"','href="#cc-photo-'+g.id+'"','src="'+e.asset.path+'"','href="'+e.specimen+'.html"']);
     compare(page,['href="'+route+'#'+key+'"','archive-not-for-sale']);
     assert.doesNotMatch(page,/"@type"\s*:\s*"Offer"/);
   }
 }
});

test('a stale observation, changed canonical owner, or missing membership silently removes the entire affected comparison and return links only',()=>{
 const base=make(), code='archive-baking-serving-dishes';
 const outline=profiles[code].profiles[0], row=outline.specimens[0];
 base.pins[row.specimen].record_sha256='0'.repeat(64);
 const partial=atlas.select(base), escape=s=>s;
 assert.deepEqual(partial.get(code).map(p=>p.id),['cc-photo-dish-wall-profile','cc-photo-dish-grip-form','cc-photo-unusual-serving-perimeters']);
 assert.doesNotMatch(atlas.backLinks(partial,row.specimen,'en',escape),/cc-photo-dish-outline/);
 assert.equal(partial.get('archive-cocottes').length,1);
 const noMember=make(); noMember.themes[0].objects=noMember.themes[0].objects.filter(o=>o.slug!==row.specimen);
 assert.equal(atlas.select(noMember).get(code).length,3);
 const moved=make(); moved.themes[0].landing.route='different-owner.html';
 assert.equal(atlas.select(moved).has(code),false);
 const linked=make(); linked.linked.add(row.specimen);
 assert.equal(atlas.select(linked).get(code).length,3);
});

test('anatomy rejects invalid features, repeated specimen/sections and incomplete translations',()=>{
 const key='archive-baking-serving-dishes';
 const wrong=structuredClone(profiles);wrong[key].profiles[0].specimens[0].feature='brand-guessed';
 assert.throws(()=>atlas.select(make(),wrong),/collector-photo edge/);
 const repeated=structuredClone(profiles);repeated[key].profiles.push(repeated[key].profiles[0]);
 assert.throws(()=>atlas.select(make(),repeated),/collector-photo profile/);
 const badText=structuredClone(profiles);delete badText[key].profiles[0].specimens[1].request.fr;
 assert.throws(()=>atlas.select(make(),badText),/collector-photo edge/);
});
