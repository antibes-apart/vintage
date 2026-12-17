'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const {connect,paths}=require('../scripts/pseo/archive-release/archive-buying-journeys.cjs');
const root=path.resolve(__dirname,'..'),base='https://cookandcollect.eu';
const read=q=>fs.readFileSync(path.join(root,q.slice(1)),'utf8');
const isOwner=(html,route)=>html.includes('rel="canonical" href="'+base+route+'"')&&!/name="robots"[^>]*noindex/.test(html);
const esc=x=>x;
test('only the two reviewed bilingual owner pairs receive stable reciprocal buyer-evidence pointers',()=>{
 const apply=(r=read)=>connect({read:r,isOwner,esc});
 const a=apply();
 assert.equal(a.size,8);
 for(const row of paths)for(const lang of ['en','fr']){
  const archiv='/'+lang+'/archive/'+row.archive, guide='/'+lang+'/guides/'+row.guide;
  assert.ok(a.get(archiv).includes('href="../guides/'+row.guide+'#'+row.guideAnchor+'"'));
  assert.ok(a.get(guide).includes('href="../archive/'+(row.archive==='index.html'?'':row.archive)+'#'+row.archiveAnchor+'"'));
 }
 assert.deepEqual(apply(q=>a.get(q)??read(q)),a);
});
test('missing or duplicate evidence in one locale holds the whole pair, and leaves the other pair available',()=>{
 const bad='/fr/archive/reference-archive-cocottes.html';
 const duplicate=read(bad)+'<section id="cc-cocotte-photo-lookup"></section>';
 const a=connect({read:q=>q===bad?duplicate:read(q),isOwner,esc});
 assert.equal(a.size,4);
 assert.equal(a.has('/fr/guides/vintage-cocotte-photo-checklist.html'),false);
 assert.equal(a.has('/en/guides/vintage-cocotte-photo-checklist.html'),false);
});
