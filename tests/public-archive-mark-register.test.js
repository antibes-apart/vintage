'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const register=require('../scripts/pseo/archive-release/public-archive-mark-register.cjs');
const sourceDir=path.resolve('archive');
const records=Object.keys(register.evidence).map(slug=>JSON.parse(fs.readFileSync(path.join(sourceDir,slug,'info.json'),'utf8')));
test('mark register emits literal readings and sides only from exact public records',()=>{
 const model=register.derive(sourceDir,records);
 assert.equal(model.slugs.size,11);
 const flattened=Object.values(model.groups).flat();
 assert.equal(flattened.length,18);
 assert.equal(flattened.flatMap(m=>m.sources.flatMap(s=>s.locations)).length,27);
 const underside=[{en:'Underside',fr:'Dessous'}];
 const baking=flattened.find(m=>m.text==='32').sources;
 assert.equal(baking.length,3);
 assert.ok(baking.every(x=>JSON.stringify(x.locations)===JSON.stringify(underside)));
 const unknown=baking.find(x=>x.slug==='baking-dish-listed-ref-32-91956b9a2f');
 assert.ok(unknown);
 assert.ok(!flattened.find(m=>m.text==='LE CREUSET').sources.some(x=>x.slug===unknown.slug));
 assert.deepEqual(flattened.find(m=>m.text==='25').sources.map(x=>x.slug),['baking-dish-listed-ref-25-64df806c39']);
 const mark=flattened.find(m=>m.text==='31');
 assert.equal(mark.sources.length,1);
 assert.deepEqual(mark.sources[0].locations,[{en:'Lid',fr:'Couvercle'}]);
 assert.doesNotMatch(mark.sources[0].en,/paul bocuse|staub/i);
 const d=flattened.find(m=>m.text==='D');
 assert.deepEqual(d.sources[0].locations,[{en:'Lid',fr:'Couvercle'},{en:'Body',fr:'Corps'}]);
 assert.equal(flattened.some(m=>m.text==='29'),false);
});
test('byte drift, added assertions and shop links suppress register and reciprocal link',()=>{
 const sample=records[0],args={read:file=>Buffer.concat([fs.readFileSync(file),Buffer.from(' ')])};
 for(const [input,opts] of [[sample,args],[{...sample,shop_item:'example'},{}],
  [{...sample,markings:[...sample.markings,{text:'extra',where:{en:'Body',fr:'Corps'}}]},{}],
  [{...sample,en:{...sample.en,title:'mismatched title'}},{}]]){
  const model=register.derive(sourceDir,[input],opts);
  assert.equal(model.slugs.size,0);
  assert.equal(register.render(model,'en',x=>x),'');
  assert.equal(register.link(model,sample.slug,'en'),'');
 }
});
for(const code of ['en','fr'])test(code+' mark snippets point only to corresponding canonical archived records',()=>{
 const hub=fs.readFileSync(code+'/archive/index.html','utf8');
 const block=hub.match(/<section id="cc-archive-mark-register"[\s\S]+?<\/section>/)[0];
 assert.match(block,/<strong>MADE IN FRANCE COUSANCES 20<\/strong>/);
 const links=[...block.matchAll(/href="([a-z0-9-]+)\.html#cc-archive-recorded-markings"/g)];
 assert.equal(new Set(links.map(x=>x[1])).size,11);
 for(const [,slug] of links){
  const html=fs.readFileSync(code+'/archive/'+slug+'.html','utf8');
  assert.ok(html.includes('id="cc-archive-recorded-markings"'));
  assert.ok(html.includes('href="index.html#cc-archive-mark-register"'));
  assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+code+'/archive/'+slug+'.html"'));
 }
});
