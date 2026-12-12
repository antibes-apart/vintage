'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {adaptExisting,projectGroup}=require('./measurement-adapter.cjs');
const source={shop:require('../../../scripts/pseo/shop-model-comparisons.json'),frSizes:require('../../../scripts/pseo/size-guides-fr.json'),enSize:require('../../../guide-size-pilot.json')};
test('real manifests yield two makers, seven specimens and exactly their three existing owners',()=>{
 const groups=adaptExisting(source);
 assert.deepEqual(groups.map(g=>g.records.length),[2,2,3]);
 assert.equal(new Set(groups.flatMap(g=>g.records.map(r=>r.makerId))).size,2);
 assert.deepEqual(groups.map(g=>g.owner),['en/shop/vintage-cousances.html','fr/guides/cocotte-cousances-24-dimensions.html','en/guides/vintage-le-creuset-25-dimensions.html']);
});
test('comparison axes are never mixed; unknown 31 cm remains visible but excluded',()=>{
 const [a,b,c]=adaptExisting(source);
 assert.deepEqual(a.comparableAxes,[]);
 assert.deepEqual(a.records[1].measurements[0].range,[31,31]);
 assert.deepEqual(b.comparableAxes.map(x=>x.axis),['opening-rim-span:cm']);
 assert.deepEqual(c.comparableAxes.map(x=>x.axis),['overall-handle-span:cm']);
 assert.deepEqual(c.comparableAxes[0].values.map(x=>x.range[0]),[30,29.5,31.5]);
});
test('drift cannot promote listing language to evidence or open arbitrary routes',()=>{
 const changed=structuredClone(source);
 changed.shop.comparisons[0].pieces[1].note='31 cm outside rim';
 assert.deepEqual(adaptExisting(changed)[0].records[1].measurements,[]);
 changed.enSize.route='en/guides/unsupported.html';
 assert.throws(()=>adaptExisting(changed),/source owner changed/);
});
test('duplicate items do not count as two measurements',()=>{
 const [a]=adaptExisting(source);
 assert.throws(()=>projectGroup({...a,records:[a.records[0],a.records[0]]}),/Duplicate comparison specimen/);
});
