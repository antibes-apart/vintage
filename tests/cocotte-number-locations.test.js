'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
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
  // The actual product may be sold or removed later. Build a deliberately
  // available synthetic catalogue row and let the existing evidence pins gate
  // it; do not make a release test depend on historical stock staying available.
  const shape = require('../scripts/commerce/shape-stock-evidence.json')[product];
  const item = {id:product,title:'Test Cousances cocotte',description:shape.evidence,
    category:'Cocottes',price:'110€',cover:'items/'+product+'/cover.jpg',
    images:['items/'+product+'/cover.jpg'],sold:false,directSale:true};
  const files = require('../scripts/pseo/size-guides-fr.json').flatMap(g=>g.specimens).find(x=>x.id===product);
  const pinsMatch = [files.markPhoto,files.tapePhoto].every(([file,hash])=>{
    const f = path.join('items',product,file);
    return fs.existsSync(f) && createHash('sha256').update(fs.readFileSync(f)).digest('hex') === hash;
  });
  const fixture = {items:[item],selection:[]};
  assert.equal(eligible(process.cwd(),fixture),pinsMatch);
  for (const change of [{sold:true},{curated:true},{directSale:false}]) {
    assert.equal(eligible(process.cwd(),{...fixture,items:[{...item,...change}]}),false);
  }
  assert.equal(eligible(process.cwd(),{...fixture,selection:[{id:product}]}),false);
  assert.equal(eligible(process.cwd(),{...fixture,items:[]}),false);
});

for(const lang of ['en','fr']) test(lang+' existing owners link to one identification comparison',()=>{
  const read = route => fs.readFileSync(lang+'/'+route+'.html','utf8');
  const guide = read('guides/european-enamelled-cast-iron-makers');
  const block = guide.split('<!--number-locations-->')[1].split('<!--/number-locations-->')[0];
  assert.equal((block.match(/<img /g)||[]).length,3);
  const itemPath = 'collection/'+product;
  const itemPage = l => {
    const f = l+'/'+itemPath+'.html';
    return fs.existsSync(f) ? fs.readFileSync(f,'utf8') : '';
  };
  const stockLink = eligible(process.cwd(),manifest) && ['en','fr'].every(l=>{
    const page = itemPage(l);
    return page.includes('data-purchasable="true"') && page.includes('data-cc-shape-context');
  });
  assert.equal(/24–25|24 à 25/.test(block),stockLink);
  assert.equal(block.includes('../'+itemPath+'.html'),stockLink);
  assert.doesNotMatch(block,/schema.org|data-enquiry|item-card/);
  const target = '../guides/european-enamelled-cast-iron-makers.html#cc-cocotte-number-locations';
  for(const route of ['archive/reference-archive-cocottes','guides/le-creuset-dating-guide'])
    assert.equal(read(route).split(target).length,2);
  assert.equal(itemPage(lang).split(target).length,stockLink ? 2 : 1);
});
