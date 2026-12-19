'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),sourceDir=path.join(root,'archive');
const feature=require('../scripts/pseo/archive-release/collector-photo-requests.cjs');
const data=require('../scripts/pseo/archive-release/collector-photo-requests.json');
const profile=data.profiles[0], records=profile.specimens.map(row=>({...require('../archive/'+row.specimen+'/info.json'),slug:row.specimen}));
const pins=require('../archive/public-photo-release.json').objects,linked=new Map();
const input={records,pins,linked,sourceDir,outRoot:root};
const id='cc-photo-'+profile.id;
test('collector photo graph projects four typed and exactly pinned evidence rows',()=>{
 const projections=feature.select(input);
 assert.equal(projections.length,1);
 assert.deepEqual(projections[0].cards.map(r=>r.feature),['body-attachment','rim-attachment','handle-end','grip-opening']);
 assert.deepEqual(projections[0].cards.map(r=>r.image),profile.specimens.map(r=>r.asset.path));
 for(const locale of ['en','fr']){
  const read=file=>fs.readFileSync(path.join(root,locale,'archive',file),'utf8');
  const hub=read('index.html');
  assert.equal(hub.split('href="#'+id+'"').length,2);
  assert.equal(hub.split('id="'+id+'"').length,2);
  for(const [i,row] of profile.specimens.entries()){
   const cid=id+'-'+row.feature;
   const body=hub.split('id="'+cid+'"')[1]?.split('</article>')[0];
   assert.ok(body?.includes('href="'+row.specimen+'.html"'));
   assert.ok(body?.includes(row.asset.path));
   assert.ok(body?.includes(profile.copy[locale].evidence) && body?.includes(profile.copy[locale].request));
   assert.ok(body?.indexOf(row.observation[locale])<body?.indexOf(row.request[locale]));
   const page=read(row.specimen+'.html');
   assert.equal(page.split('href="./#'+cid+'"').length,2);
   assert.ok(page.includes('class="archive-not-for-sale"')&&page.includes('rel="canonical" href="https://cookandcollect.eu/'+locale+'/archive/'+row.specimen+'.html"'));
   assert.equal(projections[0].cards[i].cardId,cid);
  }
  assert.ok(!read('red-square-ribbed-grill-with-side-loop-grips.html').includes('href="./#'+id+'-rim-attachment"'));
 }
});
test('collector photo graph suppresses every link when required evidence is gone, reclassified, a shop owner, or unpinned',()=>{
 const victim=records[0],slug=victim.slug;
 const variants=[
  {...input,records:records.slice(1)},
  {...input,records:[{...victim,brand:'other'},...records.slice(1)]},
  {...input,records:[{...victim,category:'Other'},...records.slice(1)]},
  {...input,records:[{...victim,shop_item:'some-product'},...records.slice(1)]},
  {...input,linked:new Map([[slug,'some-item']])},
  {...input,pins:{...pins,[slug]:{...pins[slug],gallery_owner:'x'}}},
  {...input,pins:{...pins,[slug]:{...pins[slug],record_sha256:'0'.repeat(64)}}},
  {...input,outRoot:__dirname}
 ];
 for(const item of variants){
  const closed=feature.select(item);
  assert.deepEqual(closed,[]);
  assert.equal(feature.shortcuts(closed,'fr',String),'');
  assert.equal(feature.render(closed,'en',String),'');
  assert.equal(feature.backLinks(closed,slug,'en',String),'');
 }
 const badImage=structuredClone(data);badImage.profiles[0].specimens[0].asset.sha256='f'.repeat(64);
 assert.deepEqual(feature.select(input,badImage),[]);
});
test('collector photo graph rejects repeat locations, untyped locations, and missing translations',()=>{
 for(const bad of [
  r=>{r[1].feature=r[0].feature},
  r=>{r[0].feature='looks-vintage'},
  r=>{delete r[0].request.fr},
  r=>{r.push(r[0])}
 ]){
  const copy=structuredClone(data);
  bad(copy.profiles[0].specimens);
  assert.throws(()=>feature.select(input,copy),/Invalid/);
 }
});
