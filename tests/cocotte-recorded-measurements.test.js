'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const dims=require('../scripts/pseo/archive-release/cocotte-recorded-measurements.cjs');
const sourceDir=path.resolve('archive');
const records=Object.keys(dims.pins).map(slug=>JSON.parse(fs.readFileSync(path.join(sourceDir,slug,'info.json'),'utf8')));
const owners=[{id:dims.owner,landing:{route:dims.route,archiveOnly:true}}];
test('only exact public cocotte records produce comparable recorded axes with identical source precision',()=>{
 const model=dims.admit(sourceDir,records,owners);
 assert.equal(model.bySlug.size,6);
 assert.deepEqual(Object.values(model.groups).map(v=>v.length),[3,2,1]);
 assert.equal(model.groups.axes[0].dimensions[0].value.fr,'environ 19,5 cm');
 assert.equal(model.groups.one[0].dimensions.some(d=>d.label.en==='Width'),false);
});
test('outdated source, a commercial link or an ambiguous owner prevents measurements from being promoted',()=>{
 const sample=records[0];
 for(const [rs,os,opts] of [[records,[],{}],[records,[{id:dims.owner,landing:{route:"unrelated.html"}}],{}],
  [[{...sample,shop_item:'example'}],owners,{}],
  [[sample],owners,{read:file=>Buffer.concat([fs.readFileSync(file),Buffer.from(' ')])}],
  [[{...sample,dimensions:sample.dimensions.slice(1)}],owners,{}]]){
  const m=dims.admit(sourceDir,rs,os,opts);assert.equal(m.bySlug.size,0);
  assert.equal(dims.link(m,sample.slug,'en'),'');
 }
});
for(const code of ['en','fr'])test(code+' recorded measurements link only to the six corresponding existing canonical sections',()=>{
 const html=fs.readFileSync(code+'/archive/'+dims.route,'utf8');
 const block=html.match(/<section id="cc-cocotte-recorded-measurements"[\s\S]+?<\/section>/)[0];
 const links=[...block.matchAll(/href="([a-z0-9-]+)\.html#cc-archive-recorded-dimensions"/g)];
 assert.equal(links.length,6);
 assert.match(block,code==='fr'?/environ 19,5 cm/:/about 19\.5 cm/);
 for(const [,slug] of links){
  const record=fs.readFileSync(code+'/archive/'+slug+'.html','utf8');
  assert.match(record,/id="cc-archive-recorded-dimensions"/);
  assert.ok(record.includes('href="'+dims.route+'#'+dims.section+'"'));
  assert.ok(record.includes('rel="canonical" href="https://cookandcollect.eu/'+code+'/archive/'+slug+'.html"'));
 }
});
