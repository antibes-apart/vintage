const {test}=require('node:test');
const assert=require('node:assert/strict');
const {archiveAlternatives}=require('../scripts/pseo/archive-release/commerce.cjs');
const make=(id,x={})=>({id,category:'Cocottes',title:id,...x});
test('archive commercial alternatives are same category, not buy links for archived or unavailable pieces',()=>{
 const o={brand:'le-creuset',category:'Cocottes',shop_item:'archived'};
 const xs=[make('other'),make('archived'),make('same'),make('sold',{sold:true}),make('reserved',{status:'reserved'}),make('marketplace',{directSale:false}),make('hidden',{hidden:true}),make('wrong',{category:'Fondues'}),make('duplicated'),make('duplicated',{reserved:true})];
 assert.deepEqual(archiveAlternatives(o,{items:xs},x=>['wrong','same','sold'].includes(x.id)).map(x=>x.id),['same','other']);
 assert.deepEqual(archiveAlternatives({...o,category:'Other'},{items:xs}),[]);
 assert.deepEqual(archiveAlternatives({...o,brand:'other'},{items:xs},()=>true).map(x=>x.id),['other','same']);
});
