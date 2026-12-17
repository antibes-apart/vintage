'use strict';
const fs=require('node:fs'),{test}=require('node:test'),assert=require('node:assert/strict');
const {directory,prefix,root}=require('../scripts/pseo/archive-release/archive-gallery-directory.cjs');
const graph=require('../archive/relationship-graph.json');
const {ownerRoute}=require('../scripts/pseo/archive-release/archive-graph.cjs');
test('archive gallery directory uses canonical owner paths, and cannot mint specimen URLs',()=>{
 const item={slug:'supporting-regression-view',fr:{title:'Photo'},en:{title:'Photo'}};
 const owner={id:'present',titles:{en:'Group',fr:'Groupe'},galleryOnly:[item]};
 const parts=directory([owner],'en');
 assert.equal(parts.count,1);
 assert.equal(parts.sections[0].members[0].href,'#'+prefix+item.slug);
 assert.throws(()=>directory([{...owner,galleryOnly:[{...item,slug:'../unsafe'}]}],'en'),/Invalid public gallery directory/);
 assert.throws(()=>directory([{...owner,parent:'missing'}],'en'),/canonical owner/);
 assert.throws(()=>directory([{...owner,galleryOnly:[item,item]}],'en'),/Invalid public gallery directory/);
});
for(const code of ['en','fr'])test(code+' all existing gallery-only examples link to precisely scoped owner anchors',()=>{
 const h=fs.readFileSync(code+'/archive/index.html','utf8');
 const block=h.match(new RegExp('<section id="'+root+'"[\\s\\S]+?<\\/section>'))[0];
 const links=[...block.matchAll(/href="((?:[a-z0-9-]+\.html)?)#cc-archive-gallery-([a-z0-9]+(?:-[a-z0-9]+)*)"/g)];
 const expected=Object.entries(graph.galleryOnly);
 assert.equal(links.length,expected.length);
 assert.deepEqual(links.map(x=>x[2]).sort(),expected.map(x=>x[0]).sort());
 for(const [,route,slug] of links){
  const destination=ownerRoute(graph.owners,graph.galleryOnly[slug]);
  assert.equal(route||'index.html',destination);
  const target=fs.readFileSync(code+'/archive/'+destination,'utf8');
  const matches=[...target.matchAll(new RegExp('id="'+prefix+slug+'"','g'))];
  assert.equal(matches.length,1);
  assert.equal(fs.existsSync(code+'/archive/'+slug+'.html'),false);
 }
});
