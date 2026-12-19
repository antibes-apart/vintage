'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const measures=require('../scripts/pseo/archive-release/archive-measurement-views.cjs');
const data=require('../scripts/pseo/archive-release/archive-measurement-views.json');
const {validate}=require('../scripts/pseo/measurement-contract.cjs');
const f=data.families[0], owner=f.owner,route='reference-archive-cocottes.html';
const build=()=>{
 const records=f.specimens.map(s=>require('../archive/'+s.specimen+'/info.json'));
 return {records,pins:structuredClone(require('../archive/public-photo-release.json').objects),linked:new Set(),
 themes:[{id:owner,landing:{route},objects:records}],sourceDir:path.resolve('archive'),outRoot:path.resolve('.')};
};
test('compares only equivalent proof and leaves a missing handle span visibly unspecified',()=>{
 const groups=measures.select(build()).get(owner);assert.equal(groups.length,1);
 const g=groups[0];assert.equal(g.rows.length,2);
 assert.deepEqual(g.comparable,[{axis:'opening-rim-span',unit:'cm',count:2},{axis:'body-height',unit:'cm',count:2}]);
 assert.ok(g.columns.some(x=>x.axis==='overall-handle-span'&&x.count===1));
 assert.equal(g.rows.filter(r=>r.measurements.has('overall-handle-span:cm')).length,1);
 for(const l of ['fr','en']){
  const dir=l+'/archive/',hub=fs.readFileSync(dir+route,'utf8');
  assert.match(hub,/<th scope="col">[^<]+\(cm\)/);
  assert.match(hub,/24–26 cm/);
  assert.ok(hub.includes(l==='fr'?'Aucun relevé sur cet axe':'Not recorded for this axis'));
  assert.ok(fs.readFileSync(dir+'index.html','utf8').includes('href="'+route+'#cc-measured-cocotte-photo-spans"'));
  for(const s of f.specimens){
   const rec=fs.readFileSync(dir+s.specimen+'.html','utf8');
   assert.ok(rec.includes('href="'+route+'#cc-measured-cocotte-photo-spans-'+s.specimen+'"'));
   assert.ok(rec.includes('archive-not-for-sale'));assert.doesNotMatch(rec,/"@type"\s*:\s*"Offer"/);
  }
 }
});
test('stale measurements or owner, incompatible units and sparse results do not publish a comparison',()=>{
 const stale=build();stale.pins[f.specimens[0].specimen].record_sha256='0'.repeat(64);
 assert.equal(measures.select(stale).size,0);
 const moved=build();moved.themes[0].landing.route='another.html';
 assert.equal(measures.select(moved).size,0);
 const linked=build();linked.linked.add(f.specimens[0].specimen);
 assert.equal(measures.select(linked).size,0);
 const other=structuredClone(data);
 for(const o of other.families[0].specimens[0].observations){o.unit='mm';o.range=[o.range[0]*10,o.range[1]*10];}
 assert.equal(measures.select(build(),other).size,0);
});
test('measurement contract rejects invalid bounds, inferred numeric marks, path traversal and mixed owners',()=>{
 const sha='a'.repeat(64), specimenId='plain-vessel', makerId=null,reference=null;
 const put=(axis,source,range=[10,11],unit='cm')=>validate({specimenId,makerId,reference,measurements:[{axis,unit,range,source}]});
 const photo={kind:'archive-photo',specimenId,file:'/img/archive-specimens/plain-vessel/view-2.webp',sha256:sha};
 assert.doesNotThrow(()=>put('body-height',photo));
 assert.throws(()=>put('body-height',{kind:'listing',specimenId}),/measurement evidence/);
 assert.throws(()=>put('body-height',photo,[11,10]),/measurement evidence/);
 assert.throws(()=>put('body-height',photo,[11,Infinity]),/measurement evidence/);
 assert.throws(()=>put('body-height',photo,[10,11],'l'),/measurement evidence/);
 assert.throws(()=>put('body-height',{...photo,file:'/img/archive-specimens/plain-vessel/../view-2.webp'}),/measurement evidence/);
 assert.throws(()=>put('body-height',{...photo,specimenId:'other'}),/measurement evidence/);
});
