'use strict';
require('./fixtures/c-seo-audit/measurement-contract.test.cjs');
require('./fixtures/c-seo-audit/measurement-adapter.test.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadReviewedComparisons}=require('../scripts/pseo/reviewed-comparisons.cjs');
test('reviewed data maps exactly to legacy inputs on the current three page owners',()=>{
 const fresh=loadReviewedComparisons();
 const expected={
   shop:require('../scripts/pseo/shop-model-comparisons.json'),
   frSizes:require('../scripts/pseo/size-guides-fr.json'),
   enSize:require('../guide-size-pilot.json')
 };
 assert.deepEqual(fresh, expected);
});
