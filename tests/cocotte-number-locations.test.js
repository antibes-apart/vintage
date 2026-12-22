'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {select,eligible} = require('../scripts/pseo/archive-release/cocotte-number-locations.cjs');
const evidence = require('../scripts/pseo/archive-release/cocotte-number-locations.json');
const {objects:pins} = require('../archive/public-photo-release.json');
const manifest = require('../manifest.json');
const product = 'cousances-cast-iron-dutch-oven-no-24-made-in-franc';
const records = [...evidence.observations,...evidence.references].map(r => require('../archive/'+r.specimen+'/info.json'));
const args = {records,pins,linked:new Map(),outRoot:process.cwd(),sourceDir:path.resolve('archive')};

test('number views require released matching photos and independent archive records',()=>{
  const selected = select(args);
  assert.equal(selected.size,5);
  assert.equal(new Set([...selected.values()].map(r => r.specimen)).size,5);
  assert.equal(selected.get('lid-28').part.en,'Lid');
  assert.equal(selected.get('underside-28').part.en,'Underside');
  assert.equal(selected.get('underside-20').text,'20');
  assert.equal(selected.get('ref-20').text,undefined);
  assert.equal(selected.get('ref-24').text,undefined);
  const stale = structuredClone(evidence);
  stale.observations[0].assets[0].sha256 = '0'.repeat(64);
  assert.equal(select(args,stale).has('lid-28'),false);
  assert.equal(select({...args,linked:new Map([[selected.get('ref-24').specimen,true]])}).size,4);
});

test('only available regular stock can link back from the number comparison',()=>{
  const item = manifest.items.find(x => x.id === product);
  assert.ok(eligible(process.cwd(),manifest));
  for (const change of [{sold:true},{curated:true},{directSale:false}]) {
    assert.ok(!eligible(process.cwd(),{...manifest,items:[{...item,...change}]}));
  }
});

for(const lang of ['en','fr']) test(lang+' existing owners link to one identification comparison',()=>{
  const read = route => fs.readFileSync(lang+'/'+route+'.html','utf8');
  const guide = read('guides/european-enamelled-cast-iron-makers');
  const block = guide.split('<!--number-locations-->')[1].split('<!--/number-locations-->')[0];
  assert.equal((block.match(/<img /g)||[]).length,3);
  assert.match(block,/24–25|24 à 25/);
  assert.ok(block.includes('../collection/'+product+'.html'));
  assert.doesNotMatch(block,/schema.org|data-enquiry|item-card/);
  for(const route of ['archive/reference-archive-cocottes','guides/le-creuset-dating-guide','collection/'+product])
    assert.equal(read(route).split('../guides/european-enamelled-cast-iron-makers.html#cc-cocotte-number-locations').length,2);
});
