'use strict';
const fs=require('node:fs'),path=require('node:path');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {select,rows}=require('../scripts/pseo/archive-release/warmer-supported-area.cjs');
test('warmer fit uses two exact already-released views or does not show',()=>{
 assert.equal(select('archive','.').length,2);
 assert.deepEqual(select('archive',path.resolve('missing')),[]);
});
for(const l of ['en','fr'])test(l+' warmer route protects original base comparison and adds exact archive references without extra pictures',()=>{
 const h=fs.readFileSync(l+'/archive/reference-vintage-table-food-warmers.html','utf8');
 assert.equal(h.split('id="cc-warmer-supported-area"').length,2);
 assert.equal(h.split('id="cc-warmer-base-compare"').length,2);
 const b=h.match(/<section class="cc-warmer-fit"[\s\S]+?<\/section>/)[0];
 assert.doesNotMatch(b,/<img|[0-9]+\s*(cm|mm)|€/i);
 for(const {slug} of rows){
   assert.ok(b.includes('href="'+slug+'.html"'));
   assert.ok(fs.readFileSync(l+'/archive/'+slug+'.html','utf8').includes('archive-not-for-sale'));
 }
});
