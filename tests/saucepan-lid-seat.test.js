'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {select,render,link,profile}=require('../scripts/pseo/archive-release/saucepan-lid-seat.cjs');
const root=path.join(__dirname,'..'),sourceDir=path.join(root,'archive');
const read=q=>fs.readFileSync(path.join(root,q),'utf8');

test('archive comparison uses three canonical specimens and five exact approved images in both locales',()=>{
 for(const locale of ['fr','en']){
  const dir=locale+'/archive/',hub=read(dir+'index.html');
  const section=hub.match(/<section class="archive-section cc-compare" id="cc-saucepan-lid-seat"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section,locale==='fr'?/taille nominale ne sont pas forcément interchangeables/:/same nominal size will fit/);
  assert.equal((section.match(/<article>/g)||[]).length,3);
  assert.equal((section.match(/<img /g)||[]).length,5);
  assert.ok(hub.includes('id="cc-collector-evidence-paths"'));
  for(const {specimen,views} of profile.cases){
   assert.ok(section.includes('href="'+specimen+'.html"'));
   for(const {asset} of views)assert.ok(section.includes('src="'+asset.path+'"'));
   const record=read(dir+specimen+'.html');
   assert.ok(record.includes('rel="canonical" href="https://cookandcollect.eu/'+dir+specimen+'.html"'));
   assert.ok(record.includes('href="/'+dir+'#cc-saucepan-lid-seat"'));
   assert.match(record,/class="archive-not-for-sale"/);
  }
  assert.equal((hub.match(/id="cc-saucepan-lid-seat"/g)||[]).length,1);
 }
});

test('missing release pin, membership, or linked status drops the entire comparison and all backlinks',()=>{
 const records=profile.cases.map(c=>JSON.parse(read('archive/'+c.specimen+'/info.json')));
 const pins=JSON.parse(read('archive/public-photo-release.json')).objects;
 const inputs={records,pins,linked:new Map(),themes:[{id:profile.owner,objects:records}],sourceDir,outRoot:root};
 assert.deepEqual(select(inputs).map(r=>r.photos.length),[2,2,1]);
 const missing={...pins};delete missing[profile.cases[0].specimen];
 const changed=structuredClone(profile);changed.cases[0].views[0].asset.sha256='f'.repeat(64);
 for(const rows of [select({...inputs,pins:missing}),select({...inputs,themes:[]}),select({...inputs,linked:new Map([[records[0].slug,'/sold']])}),select(inputs,changed)]){
  assert.deepEqual(rows,[]);
  assert.equal(render(rows,'fr',String),'');
  assert.equal(link(rows,records[0].slug,'en',String),'');
 }
});
