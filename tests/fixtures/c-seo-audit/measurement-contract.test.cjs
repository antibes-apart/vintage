'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {validate,asComparable}=require('./measurement-contract.cjs');
const photo=(specimenId,[file,sha256])=>({kind:'photo',specimenId,file,sha256});
const market=require('../../../scripts/pseo/shop-model-comparisons.json').comparisons[0];
const fr=require('../../../scripts/pseo/size-guides-fr.json')[0];
const en=require('../../../guide-size-pilot.json');
const s16=market.pieces.map(({id,note})=>{
 const source={kind:'listing',specimenId:id};
 return {specimenId:id,makerId:'cousances',reference:{kind:'model',literal:'16',surface:'unknown',source},measurements:note.includes('31 cm')?[{axis:'unknown',unit:'cm',range:[31,31],source}]:[]};
});
const s24=fr.specimens.map(row=>({specimenId:row.id,makerId:fr.makerId,
 reference:{kind:'observed-mark',literal:fr.mark,surface:row.surface,source:photo(row.id,row.markPhoto)},
 measurements:[{axis:'opening-rim-span',unit:'cm',range:row.range,source:photo(row.id,row.tapePhoto)}]}));
const s25=en.specimens.map(row=>{
 const match=row.lengthText.match(/Length approx\. ([\d.]+) cm handle to handle/);
 assert.ok(match);
 const width=Number(match[1]);
 return {specimenId:row.id,makerId:'le-creuset',reference:{kind:'observed-mark',literal:'25',surface:'base',source:photo(row.id,[row.mark.file,row.mark.sha256])},measurements:[{axis:'overall-handle-span',unit:'cm',range:[width,width],source:photo(row.id,[row.tape.file,row.tape.sha256])}]};
});
test('three existing groups enter the same contract (seven items, two manufacturers)',()=>assert.equal([...s16,...s24,...s25].map(validate).length,7));
test('the labeled 31 cm stays known but incomparable, and Model 16 is not a measurement',()=>{
 assert.equal(s16[0].measurements.length,0);
 assert.deepEqual(s16[1].measurements[0].range,[31,31]);
 assert.equal(asComparable(s16[1].measurements[0]),false);
});
test('a range across the rim is not overall length with handles',()=>{
 assert.ok(s24.every(x=>x.measurements[0].axis==='opening-rim-span'));
 assert.deepEqual(s25.map(x=>x.measurements[0].range[0]),[30,29.5,31.5]);
 assert.ok(s25.every(x=>x.measurements[0].axis==='overall-handle-span'&&asComparable(x.measurements[0])));
});
test('rejects unsupported axis, swapped sources and falsely photo-observed model number',()=>{
 const r=structuredClone(s16[1]);r.measurements[0].axis='opening-rim-span';assert.throws(()=>validate(r),/measurement evidence/);
 const swapped=structuredClone(s24[0]);swapped.measurements[0].source.specimenId=s24[1].specimenId;assert.throws(()=>validate(swapped),/measurement evidence/);
 const wrong=structuredClone(s16[0]);wrong.reference.kind='observed-mark';assert.throws(()=>validate(wrong),/reference/);
});
