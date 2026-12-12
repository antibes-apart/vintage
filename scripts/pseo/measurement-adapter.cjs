'use strict';

const {validate,asComparable}=require('./measurement-contract.cjs');
const sourceRoutes={
 shop:'en/shop/vintage-cousances.html',
 cousancesSize:'fr/guides/cocotte-cousances-24-dimensions.html',
 leCreusetSize:'en/guides/vintage-le-creuset-25-dimensions.html'
};
const modelId='compare-cousances-model-16';
const measured16='cousances-le-creuset-cast-iron-casserole-dish-mode';
const validId=/^[a-z0-9][a-z0-9-]*$/;
const image=(specimenId,[file,sha256])=>({kind:'photo',specimenId,file,sha256});

function adaptExisting({shop,frSizes,enSize}) {
 const model=shop.comparisons.find(row=>row.locale==='en' && row.category==='vintage-cousances' && row.id===modelId);
 const marked=frSizes.find(row=>row.makerId==='cousances' && row.mark==='24' && row.locale==='fr');
 if(!model || !marked || enSize.route!==sourceRoutes.leCreusetSize) throw Error('Comparison source owner changed');
 const approved16=new Set(['le-creuset-cousances-cast-iron-casserole-dish-mode',measured16]);
 if(model.pieces.length!==approved16.size || model.pieces.some(piece=>!approved16.has(piece.id)))
   throw Error('Model 16 cohort changed');
 const groups=[
 {owner:sourceRoutes.shop,locale:'en',records:model.pieces.map(({id,note})=>{
   const source={kind:'listing',specimenId:id};
   // Bind the sole listing value to its reviewed specimen and statement.
   // Wording drift downgrades the measure to absent; it cannot force an axis.
   const observed=id===measured16 && note==='The listing gives 31 cm but does not state where it was measured.';
   return {specimenId:id,makerId:'cousances',reference:{kind:'model',literal:'16',surface:'unknown',source},
     measurements:observed?[{axis:'unknown',unit:'cm',range:[31,31],source}]:[]};
 })},
 {owner:sourceRoutes.cousancesSize,locale:'fr',records:marked.specimens.map(row=>({
   specimenId:row.id,makerId:marked.makerId,
   reference:{kind:'observed-mark',literal:marked.mark,surface:row.surface,source:image(row.id,row.markPhoto)},
   measurements:[{axis:'opening-rim-span',unit:'cm',range:[...row.range],source:image(row.id,row.tapePhoto)}]
 }))},
 {owner:enSize.route,locale:'en',records:enSize.specimens.map(row=>{
   const result=/^Length approx\. ([\d.]+) cm handle to handle$/.exec(row.lengthText);
   if(!result || !/\b25\b/.test(row.markText)) throw Error('Size 25 evidence changed');
   const span=Number(result[1]);
   return {specimenId:row.id,makerId:'le-creuset',reference:{kind:'observed-mark',literal:'25',surface:'base',source:image(row.id,[row.mark.file,row.mark.sha256])},
     measurements:[{axis:'overall-handle-span',unit:'cm',range:[span,span],source:image(row.id,[row.tape.file,row.tape.sha256])}]};
 })}];
 return groups.map(projectGroup);
}

function projectGroup(group) {
 if(!Object.values(sourceRoutes).includes(group.owner)||!group.owner.startsWith(group.locale+'/')||
    !Array.isArray(group.records)||group.records.length<2) throw Error('Invalid comparison owner or cohort');
 const records=group.records.map(validate);
 const seen=new Set(),axes=new Map();
 for(const r of records) {
   if(!validId.test(r.specimenId)||seen.has(r.specimenId)) throw Error('Duplicate comparison specimen');
   seen.add(r.specimenId);
   for(const m of r.measurements.filter(asComparable)) {
     const key=m.axis+':'+m.unit;
     const bySpecimen=axes.get(key)??new Map();
     if(bySpecimen.has(r.specimenId)) throw Error('Repeated measurement axis for specimen');
     bySpecimen.set(r.specimenId,{specimenId:r.specimenId,range:[...m.range]});
     axes.set(key,bySpecimen);
   }
 }
 const comparableAxes=[...axes].filter(([,v])=>v.size>=2).map(([axis,v])=>({axis,values:[...v.values()]}));
 return {...group,records,comparableAxes};
}
module.exports={adaptExisting,projectGroup};
