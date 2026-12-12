'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {adaptExisting}=require('./measurement-adapter.cjs');
const inputs={shop:'scripts/pseo/shop-model-comparisons.json',frSizes:'scripts/pseo/size-guides-fr.json',enSize:'guide-size-pilot.json'};

function bridge(sources){
 const [model,fr,en]=adaptExisting(sources);
 const out=structuredClone(sources);
 const byId=g=>new Map(g.records.map(r=>[r.specimenId,r]));
 const index=byId(model);
 const group=out.shop.comparisons.find(g=>g.id==='compare-cousances-model-16');
 group.pieces=group.pieces.map(piece=>{
   const [m]=index.get(piece.id).measurements;
   const note=m?'The listing gives '+m.range[0]+' cm but does not state where it was measured.':
      'No measurement is stated on this listing.';
   if(note!==piece.note) throw Error('Review changed Model 16 listing copy before projection');
   return {...piece,note};
 });
 const frMap=byId(fr);
 const frGroup=out.frSizes.find(g=>g.makerId==='cousances'&&g.mark==='24'&&g.locale==='fr');
 frGroup.specimens=frGroup.specimens.map(row=>{
   const typed=frMap.get(row.id), [m]=typed.measurements;
   const photo=p=>[p.file,p.sha256];
   return {...row,surface:typed.reference.surface,markPhoto:photo(typed.reference.source),range:m.range,tapePhoto:photo(m.source)};
 });
 const enMap=byId(en);
 out.enSize.specimens=enSizeRows(out.enSize,enMap);
 return {owners:[model.owner,fr.owner,en.owner],sources:out};
}
function enSizeRows(input,map){
 return input.specimens.map(row=>{
   const typed=map.get(row.id), [m]=typed.measurements;
   return {...row,lengthText:'Length approx. '+m.range[0]+' cm handle to handle',
     mark:{...row.mark,file:typed.reference.source.file,sha256:typed.reference.source.sha256},
     tape:{...row.tape,file:m.source.file,sha256:m.source.sha256}};
 });
}
function verify(root){
 const read=f=>fs.readFileSync(path.join(root,f));
 const rebuild=()=>{
   for(const cmd of ['build.js','build-guides.js']){
     const p=spawnSync(process.execPath,[cmd],{cwd:root,encoding:'utf8'});
     if(p.status!==0) throw Error(cmd+' failed: '+p.stderr);
   }
 };
 rebuild();
 const original=Object.fromEntries(Object.entries(inputs).map(([k,f])=>[k,read(f)]));
 const projected=bridge(Object.fromEntries(Object.entries(original).map(([k,v])=>[k,JSON.parse(v)])));
 const compared=[...projected.owners,'sitemap.xml'];
 const before=new Map(compared.map(f=>[f,read(f)]));
 try {
   for(const [k,f] of Object.entries(inputs)) fs.writeFileSync(path.join(root,f),JSON.stringify(projected.sources[k],null,2)+'\n');
   rebuild();
   for(const [f,b] of before) {
     assert.ok(b.equals(read(f)),'Output changed: '+f);
     console.log('Identical: '+f);
   }
 } finally {
   for(const [k,f] of Object.entries(inputs)) fs.writeFileSync(path.join(root,f),original[k]);
 }
}
module.exports={bridge};
if(require.main===module){
 const [flag,dir]=process.argv.slice(2);
 if(flag!=='--disposable-site'||!dir) throw Error('Use an isolated, disposable site copy');
 verify(fs.realpathSync(dir));
}
