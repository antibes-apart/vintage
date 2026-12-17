'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const {pairs,select,section}=require('../scripts/pseo/archive-release/baking-listed-views.cjs');
const pins=require('../archive/public-photo-release.json').objects;
const root=path.resolve(__dirname,'..'),sourceDir=path.join(root,'archive');
const cohort=pairs.flatMap(g=>g.views.map(v=>v[0]));
const records=cohort.map(slug=>JSON.parse(fs.readFileSync(path.join(sourceDir,slug,'info.json'),'utf8')));
test('paired photo sides require four exact released assets in one reviewed existing owner',()=>{
 const themes=[{id:'archive-baking-serving-dishes',landing:{route:'reference-archive-baking-serving-dishes.html'},memberSlugs:cohort}];
 const a={records,pins,themes,sourceDir,outRoot:root};
 assert.deepEqual(select(a).map(g=>g.views.length),[2,2]);
 assert.deepEqual(select({...a,read:file=>file.endsWith('view-1-small.webp')?Buffer.from('changed'):fs.readFileSync(file)}),[]);
 assert.deepEqual(select({...a,themes:[{...themes[0],memberSlugs:cohort.slice(1)}]}),[]);
});
for(const lang of ['en','fr'])test(lang+' baking-photo pairs link to exact original records without attributing sizes',()=>{
 const base=path.join(root,lang,'archive');
 const h=fs.readFileSync(path.join(base,'reference-archive-baking-serving-dishes.html'),'utf8');
 const block=h.match(new RegExp('<section[^>]*id="'+section+'"[\\s\\S]+?<\\/section>'))[0];
 assert.equal([...block.matchAll(/<img /g)].length,4);
 assert.match(block,lang==='fr'?/ne sont pas des dimensions/:/is not a measurement/);
 assert.match(h,/id="cc-baking-mark-32"/);
 for(const slug of cohort){
  assert.ok(block.includes('href="'+slug+'.html"'));
  const specimen=fs.readFileSync(path.join(base,slug+'.html'),'utf8');
  assert.ok(specimen.includes('href="reference-archive-baking-serving-dishes.html#'+section+'"'));
  assert.match(specimen,/archive-not-for-sale/);
 }
});
