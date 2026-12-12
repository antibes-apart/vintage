"use strict";
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),archive=path.join(root,'archive');
const groups=JSON.parse(fs.readFileSync(path.join(archive,'relationship-graph.json'))).owners;
const base=JSON.parse(fs.readFileSync(path.join(archive,'specimen-comparison-links.json')));
const comps=new Map(JSON.parse(fs.readFileSync(path.join(archive,'comparisons.json'))).groups.map(x=>[x.owner,x]));
const pins=JSON.parse(fs.readFileSync(path.join(archive,'public-photo-release.json'))).objects;
const {ownerRoute}=require('../scripts/pseo/archive-release/archive-graph.cjs');
const {loadLinks}=require('../scripts/pseo/archive-release/specimen-comparison-links.cjs');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('existing published specimens point to the exact localized, semantic comparison section',()=>{
  let n=0;
  for(const x of base.links)
   for(const l of ['en','fr']){
    const source='/'+l+'/archive/'+x.specimen+'.html';
    const target=ownerRoute(groups,x.owner), id=comps.get(x.owner).id;
    const rendered=read(source);
    assert.ok(rendered.includes('class="archive-section archive-contextual-comparison"'));
    assert.ok(rendered.includes('href="'+target+'#'+id+'"'));
    assert.ok(read('/'+l+'/archive/'+target).includes('class="cc-compare" id="'+id+'"'));
    assert.ok(rendered.includes('rel="canonical" href="https://cookandcollect.eu'+source+'"'));
    n++;
   }
  assert.ok(n>=18);
});
test('revoked or changed reviewed evidence removes the contextual link',()=>{
 const x=base.links[0], live=JSON.parse(fs.readFileSync(path.join(archive,x.specimen,'info.json')));
 const theme={id:x.owner,objects:[live],parent:'archive-baking-serving-dishes'};
 const parents={id:'archive-baking-serving-dishes',landing:{route:'reference-archive-baking-serving-dishes.html'}};
 assert.equal(loadLinks(archive,[theme,parents],comps,pins).get(x.specimen).length,1);
 assert.equal(loadLinks(archive,[theme,parents],comps,{...pins,[x.specimen]:{record_sha256:'0'.repeat(64)}}).has(x.specimen),false);
 assert.equal(loadLinks(archive,[{...theme,objects:[]},parents],comps,pins).has(x.specimen),false);
 assert.equal(loadLinks(archive,[theme,parents],new Map(),pins).has(x.specimen),false);
});
