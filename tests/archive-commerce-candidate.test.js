const {test}=require('node:test');
const assert=require('node:assert/strict');
const {archiveAlternatives}=require('../scripts/pseo/archive-release/commerce.cjs');
const make=(id,x={})=>({id,category:'Cocottes',title:id,sold:false,directSale:true,...x});
test('archive commercial alternatives are same category, not buy links for archived or unavailable pieces',()=>{
 const o={brand:'le-creuset',category:'Cocottes',shop_item:'archived'};
 const xs=[make('other'),make('archived'),make('same'),make('sold',{sold:true}),make('reserved',{status:'reserved'}),make('marketplace',{directSale:false}),make('hidden',{hidden:true}),make('wrong',{category:'Fondues'}),make('duplicated'),make('duplicated',{reserved:true})];
 assert.deepEqual(archiveAlternatives(o,{items:xs},x=>['wrong','same','sold'].includes(x.id)).map(x=>x.id),['same','other']);
 assert.deepEqual(archiveAlternatives({...o,category:'Other'},{items:xs}),[]);
 assert.deepEqual(archiveAlternatives({...o,brand:'other'},{items:xs},()=>true).map(x=>x.id),['other','same']);
});

test('only current regular stock qualifies; Curated membership, unknown status and contradictory duplicate all fail closed',()=>{
 const o={brand:'le-creuset',category:'Cocottes'};
 const xs=[make('regular'),make('status',{sold:undefined,status:'Available'}),
  make('curated-flag',{curated:true}),make('curated-member'),make('unknown-stock',{sold:undefined}),
  make('unknown-seller',{directSale:undefined}),make('contradictory',{status:'sold'}),
  make('tainted'),make('tainted',{curated:true}),make('other-category',{category:'Ice Buckets'})];
 assert.deepEqual(archiveAlternatives(o,{items:xs,selection:[{id:'curated-member'}]}).map(x=>x.id),['regular','status']);
 assert.deepEqual(archiveAlternatives(o,{items:xs,selection:{}}),[]);
});
