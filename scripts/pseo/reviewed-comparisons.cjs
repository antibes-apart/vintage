'use strict';
const {adaptExisting}=require('./measurement-adapter.cjs');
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

function loadReviewedComparisons(){
 const sources={
   shop:require('./shop-model-comparisons.json'),
   frSizes:require('./size-guides-fr.json'),
   enSize:require('../../guide-size-pilot.json')
 };
 const mode=process.env.CC_COMPARISON_MODE??'reviewed';
 if(mode==='legacy')return sources;
 if(mode!=='reviewed')throw Error('Invalid comparison mode');
 return bridge(sources).sources;
}
module.exports={bridge,loadReviewedComparisons};
