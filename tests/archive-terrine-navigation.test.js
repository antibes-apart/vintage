'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{test}=require('node:test');
const {select,refs}=require('../scripts/pseo/archive-release/terrine-navigation.cjs');
const {objects:pins}=require('../archive/public-photo-release.json');
const records=Object.keys(refs).map(x=>require('../archive/'+x+'/info.json'));
const input={sourceDir:'archive',records,pins,linked:new Map(),comparisons:new Map([['archive-baking-serving-dishes',{id:'cc-terrine-lid-rim-compare'}]])};
test('exact canonical archive terrines separate literal references and observed outlines',()=>{
 assert.equal(select(input).filter(x=>x.ref).length,3);
 assert.equal(select(input).filter(x=>!x.ref).length,2);
 assert.deepEqual(select({...input,comparisons:new Map()}),[]);
 assert.deepEqual(select({...input,records:records.filter(r=>!r.slug.includes('listed-ref'))}),[]);
});
for(const l of ['en','fr'])test(l+' preserves the prior lid/rim comparison and five records link back',()=>{
 const read=p=>fs.readFileSync(l+'/archive/'+p+'.html','utf8');
 const h=read('reference-archive-baking-serving-dishes');
 assert.equal(h.split('id="cc-terrine-evidence-index"').length,2);
 assert.equal(h.split('id="cc-terrine-lid-rim-compare"').length,2);
 for(const s of Object.keys(refs)){
   assert.ok(h.includes('href="'+s+'.html"'));
   assert.ok(read(s).includes('href="reference-archive-baking-serving-dishes.html#cc-terrine-evidence-index"'));
 }
});
