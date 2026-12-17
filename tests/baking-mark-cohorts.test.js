'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {join,resolve}=require('node:path');
const m=require('../scripts/pseo/archive-release/baking-mark-cohorts.cjs');
const reviewed=require('../scripts/pseo/archive-release/baking-mark-cohorts.json');
const root=resolve(__dirname,'..');
const sourceDir=join(root,'archive');
const records=reviewed.map(x=>JSON.parse(fs.readFileSync(join(sourceDir,x.slug,'info.json'),'utf8')));
const pins=require('../archive/public-photo-release.json').objects;
const ctx={sourceDir,outRoot:root,records,pins,linked:new Set(),themes:[{id:m.owner,landing:{route:m.route},objects:records}]};
test('baking mark cohort requires all exact archive/photo pins and a public owner',()=>{
 const rows=m.select(ctx);
 assert.equal(rows.length,3);
 assert.deepEqual(m.select({...ctx,linked:new Set([reviewed[0].slug])}),[]);
 assert.deepEqual(m.select({...ctx,themes:[]}),[]);
 assert.deepEqual(m.select({...ctx,records:records.slice(1)}),[]);
 assert.deepEqual(m.select({...ctx,outRoot:sourceDir}),[]);
 const slug=reviewed[2].slug;
 assert.deepEqual(m.select({...ctx,pins:{...pins,[slug]:{...pins[slug],gallery_owner:'withheld'}}}),[]);
 const altered=structuredClone(pins[slug]);
 altered.assets.find(a=>a.path.endsWith('/view-1-small.webp')).sha256='0'.repeat(64);
 assert.deepEqual(m.select({...ctx,pins:{...pins,[slug]:altered}}),[]);
 assert.equal(m.render('other-owner',rows,'en',x=>x),'');
});
test('bilingual build retains the terrine comparison and routes three non-sale specimens back',()=>{
 for(const lang of ['en','fr']){
  const read=name=>fs.readFileSync(join(root,lang,'archive',name),'utf8');
  const hub=read(m.route),fragment=hub.split('id="'+m.anchor+'"');
  assert.equal(fragment.length,2);
  assert.match(hub,/id="cc-terrine-lid-rim-compare"/);
  const section=fragment[1].split('</section>')[0];
  assert.match(section,/32 cm/);
  assert.match(section,/Made in France/);
  for(const {slug} of reviewed){
   assert.ok(section.includes('href="'+slug+'.html"'));
   assert.ok(section.includes('/'+slug+'/view-1-small.webp'));
   const record=read(slug+'.html');
   assert.ok(record.includes('href="'+m.route+'#'+m.anchor+'"'));
   assert.match(record,/class="archive-not-for-sale"/);
  }
 }
});
