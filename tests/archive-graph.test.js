const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {projection}=require('../scripts/pseo/archive-release/archive-graph.cjs');
function project(t, cfg, all, pins, legacy=[], linked=new Map()){
  const out=fs.mkdtempSync(path.join(require('os').tmpdir(),'cc-graph-test-'));
  t.after(()=>fs.rmSync(out,{force:true,recursive:true}));
  const file=path.join(out,'graph.json');
  fs.writeFileSync(file,JSON.stringify({schema:'CC-ARCHIVE-GRAPH/1',typedEdges:[],owners:[],...cfg}));
  return projection(file,all,linked,pins,['le-creuset','other'],['Cocottes','Ice Buckets','Baking & Serving Dishes'],legacy);
}
const cocotte=(slug,brand='other')=>({slug,brand,category:'Cocottes'});
const group=(match)=>({id:'group-archive',titles:{en:'Archive examples',fr:'Objets en archives'},match,min:2});
test('category automatically admits a newly pinned specimen and ignores unpinned and shop-linked records',t=>{
  const all=['one','two','three','four'].map(s=>cocotte(s));
  const cfg={owners:[group({category:'Cocottes'})]};
  const linked=new Map([['four',{id:'active-four'}]]);
  assert.equal(project(t,cfg,all,{one:{}},[],linked).length,0);
  assert.deepEqual(project(t,cfg,all,{one:{},two:{},four:{}},[],linked)[0].memberSlugs,['one','two']);
  assert.deepEqual(project(t,cfg,all,{one:{},two:{},three:{},four:{}},[],linked)[0].memberSlugs,['one','three','two']);
});
test('maker bucket is an explicit filter and unknown maker is not a maker',t=>{
  const all=[cocotte('known','le-creuset'),cocotte('unknown')];
  const pins={known:{},unknown:{}};
  const cfg={owners:[group({category:'Cocottes',editorialBucket:'le-creuset'})]};
  assert.equal(project(t,cfg,all,pins).length,0);
  cfg.owners[0].match.editorialBucket='other';
  assert.throws(()=>project(t,cfg,all,pins),/Invalid source category or maker bucket/);
});
test('preserves established group anchors and requires typed roles for Champagne groups',t=>{
  const all=[{slug:'moet',category:'Ice Buckets',brand:'other'},{slug:'pommery',category:'Ice Buckets',brand:'other'},{slug:'plain',category:'Ice Buckets',brand:'other'}];
  const pins={moet:{},pommery:{},plain:{}};
  const e=(specimen,value,kind='champagne-house')=>({specimen,kind,value,basis:'public-specimen-description-scoped'});
  const g=group({category:'Ice Buckets',edges:[{kind:'champagne-house',any:['moet','pommery']}]});
  const cfg={owners:[g],typedEdges:[e('moet','moet'),e('pommery','pommery','manufacturer')]};
  assert.equal(project(t,cfg,all,pins).length,0);
  cfg.typedEdges.push(e('pommery','pommery'));
  assert.deepEqual(project(t,cfg,all,pins)[0].memberSlugs,['moet','pommery']);
  assert.deepEqual(project(t,cfg,all,pins,[{id:'legacy',objects:[]}]).map(a=>a.id),['group-archive','legacy']);
});
test('rejects unsafe owner targets and uncited graph assertions',t=>{
  const g={...group({category:'Cocottes'}),guides:{fr:'../outside.html',en:'okay.html'}};
  assert.throws(()=>project(t,{owners:[g]},[],{}),/Invalid archive owner route/);
  assert.throws(()=>project(t,{typedEdges:[{specimen:'plain',kind:'manufacturer',value:'some',basis:'marketplace-title'}]},[],{}),/Unscoped archive graph edge/);
});
