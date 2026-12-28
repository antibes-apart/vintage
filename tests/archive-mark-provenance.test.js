'use strict';

const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const marks=require('../scripts/pseo/archive-release/mark-photo-provenance.cjs');
const register=require('../scripts/pseo/archive-release/public-archive-mark-register.cjs');
const data=require('../scripts/pseo/archive-release/mark-photo-provenance.json');
const current=()=>({
 records:[...new Set(data.observations.map(r=>r.specimen))].map(s=>require('../archive/'+s+'/info.json')),
 pins:structuredClone(require('../archive/public-photo-release.json').objects),linked:new Set(),
 sourceDir:path.resolve('archive'),outRoot:path.resolve('.')
});
const read=f=>fs.readFileSync(f,'utf8');
test('sixteen observations from nine public specimens are searchable apart from their roles and part labels',()=>{
 const i=current(), rows=marks.select(i);
 assert.equal(rows.length,16);assert.equal(new Set(rows.map(r=>r.image)).size,10);
 assert.deepEqual(rows.find(r=>r.text==='LE CREUSET').part,{en:'Lid',fr:'Couvercle'});
 assert.equal(rows.find(r=>r.text==='FONTIGNAC').role,'unknown-role');
 assert.equal(rows.find(r=>r.text==='FRANCE').role,'country-word');
 assert.equal(rows.find(r=>r.text==='CHAMPAGNE POMMERY').role,'champagne-house');
 assert.equal(rows.find(r=>r.text==='22').role,'literal-number');
 assert.equal(rows.find(r=>r.text==='22').part.en,'Underside');
 assert.equal(rows.find(r=>r.text==='MADE IN FRANCE').role,'country-word');
 const model=register.derive(i.sourceDir,i.records,{photoEvidence:rows});
 assert.equal(model.slugs.size,9);
 assert.equal(model.groups.inscriptions.length,8);
 for(const l of ['en','fr']){
  const dir=l+'/archive/',hub=read(dir+'index.html');
  for(const r of rows){
   assert.ok(hub.includes('data-cc-mark-reading="'+r.text+'"'));
   assert.ok(hub.includes('href="'+r.full+'"')&&hub.includes('src="'+r.image+'"'));
   const record=read(dir+r.specimen+'.html');
   assert.ok(record.includes('href="./#cc-photo-mark-provenance-'+r.feature+'"'));
   assert.ok(record.includes('id="cc-archive-recorded-markings"')&&record.includes('archive-not-for-sale'));
   assert.doesNotMatch(record,/"@type"\s*:\s*"Offer"/);
  }
  assert.ok(hub.includes('href="#cc-archive-mark-3331"')&&hub.includes('href="#cc-archive-mark-3332"'));
  assert.ok(hub.includes('RE00001')&&hub.includes('627a8bed3edd95462248292e'));
 }
});
test('photo, documentary or object provenance is not inferred when original evidence expires',()=>{
 const i=current(), g=data.observations[0], stale=i.pins[g.specimen];
 stale.assets.find(a=>!a.path.endsWith('-small.webp')&&a.path.includes('/view-2.')).sha256='0'.repeat(64);
 const valid=marks.select(i);
 assert.equal(valid.length,14);assert.ok(valid.every(o=>o.specimen!==g.specimen));
 const j=current();j.linked.add(g.specimen);
 assert.equal(marks.select(j).length,14);
 const book=structuredClone(require('../scripts/pseo/archive-release/history/evidence.json'));
 book.claims.find(a=>a.id==='ad-kind-date').reviewed=false;
 book.claims.find(a=>a.id==='cgt-marks').reviewed=false;
 const model=register.derive(i.sourceDir,i.records,{photoEvidence:valid});
 assert.doesNotMatch(marks.render(valid,model,'en',x=>x,book),/1959|RE00001|47152|CHRISTOFLE/);
});
test('uncertain characters cannot enter exact photo evidence or return a search hit',()=>{
 const j=structuredClone(data);j.observations[0].text='Gi?n';
 assert.throws(()=>marks.select(current(),j),/Invalid literal mark/);
 const scopes=structuredClone(data);scopes.observations[0].role='champagne-house';
 assert.throws(()=>marks.select(current(),scopes),/Scope mismatch/);
 const repeated=structuredClone(data);repeated.observations.push({...repeated.observations[0],id:'duplicate'});
 assert.throws(()=>marks.select(current(),repeated),/Duplicate photo-backed literal mark/);
 const {matchMarks}=require('../js/archive-title-finder.js');
 const items=[{marks:[{mark:'31',normalized:'31',parts:['lid'],location:'Lid'}]}];
 assert.equal(matchMarks(items,'31?').length,0);
 assert.equal(matchMarks(items,'31').length,1);
});

test('the four-view comparison and both dating links require every exact photograph',t=>{
 const inputs=current(),rows=marks.select(inputs);
 const positions=marks.comparePositions(rows);
 assert.deepEqual(positions.map(r=>[r.text,r.part.en]),[
  ['LE CREUSET','Underside'],['26','Underside'],['26','Lid'],['12','Lid']
 ]);
 assert.equal(new Set(positions.map(r=>r.specimen)).size,3);
 const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'cc-mark-views-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const pages=['en','fr'].map(lang=>{
  const page=lang+'/guides/le-creuset-dating-guide.html',file=path.join(root,page);
  const hub=read(lang+'/archive/index.html');
  assert.equal(hub.split('id="cc-cocotte-mark-positions"').length,2);
  const panel=hub.split('id="cc-cocotte-mark-positions"')[1].split('</section>')[0];
  for(const row of positions){
   assert.equal(hub.split('src="'+row.image+'"').length,2);
   assert.ok(panel.includes('href="'+row.full+'"'));
  }
  assert.ok(read(page).match(/id="dating-step-2"[^>]*>([\s\S]*?)<\/section>/)[1].includes('href="../archive/#cc-cocotte-mark-positions"'));
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.copyFileSync(page,file);
  return {page,file};
 });
 marks.updateDatingLinks(root,rows);
 for(const {page,file} of pages) assert.equal(read(page),read(file));
 for(const row of positions){
  const stale=current();
  stale.pins[row.specimen].assets.find(asset=>asset.path===row.full).sha256='0'.repeat(64);
  const remaining=marks.select(stale);
  assert.equal(marks.comparePositions(remaining).length,0);
  marks.updateDatingLinks(root,remaining);
  for(const {file} of pages) assert.doesNotMatch(read(file),/data-mark-positions/);
  marks.updateDatingLinks(root,rows);
  for(const {page,file} of pages) assert.equal(read(page),read(file));
 }
});
