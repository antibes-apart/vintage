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

test('a photographed house inscription admits one scoped record only while its exact release pins match', t => {
  const slug = 'piper-lettered-champagne-coolers-in-red-and-silver-toned-finis-f71be4a784';
  const root = path.resolve(__dirname, '../archive');
  const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  const graph = read('relationship-graph.json');
  const owner = graph.owners.find(row => row.id === 'archive-champagne-buckets');
  const edges = graph.typedEdges.filter(edge => edge.kind === 'champagne-house');
  const records = edges.map(edge => read(edge.specimen + '/info.json'));
  const release = read('public-photo-release.json').objects;
  const pins = Object.fromEntries(records.map(record => [record.slug, release[record.slug]]));
  const scoped = pins[slug];
  const cfg = {owners: [owner], typedEdges: edges};
  const members = current => project(t, cfg, records, current)[0].memberSlugs;
  assert.equal(members(pins).length, 4);
  assert.equal(members(pins).filter(member => member === slug).length, 1);
  assert.equal(members({...pins, [slug]: {...scoped, record_sha256: '0'.repeat(64)}}).length, 3);
  assert.equal(members({...pins, [slug]: {...scoped, assets: []}}).length, 3);
});
