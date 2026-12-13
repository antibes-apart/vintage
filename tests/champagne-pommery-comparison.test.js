'use strict';
const fs=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const group=require('../archive/comparisons.json').groups.find(g=>g.id==='cc-pommery-bucket-basin');
test('Pommery comparison references two published, archived house marks and pinned photographs',()=>{
 assert.equal(group.owner,'archive-champagne-buckets');
 assert.equal(group.cards.length,2);
 for(const card of group.cards){
  const source=JSON.parse(fs.readFileSync('archive/'+card.specimen+'/info.json','utf8'));
  assert.equal(source.category,'Ice Buckets');
  assert.match(source.en.title,/Pommery/);
  const [v]=card.views;
  assert.equal(v.width,315);assert.equal(v.height,420);
  assert.equal(createHash('sha256').update(fs.readFileSync(v.path.slice(1))).digest('hex'),v.sha256);
 }
});
test('existing FR and EN archive hubs render exactly one comparison with real same-language specimen links',()=>{
 for(const lang of ['en','fr']){
  const html=fs.readFileSync(lang+'/archive/index.html','utf8');
  assert.equal(html.split('id="cc-pommery-bucket-basin"').length,2);
  assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/archive/"'));
  const fragment=html.split('id="cc-pommery-bucket-basin"')[1].split('<!--/cc-archive-comparison-->')[0];
  for(const card of group.cards){
   assert.ok(fragment.includes('href="'+card.specimen+'.html"'));
   assert.ok(fragment.includes('src="'+card.views[0].path+'"'));
  }
  assert.doesNotMatch(fragment,/InStock|data-purchasable|data-purchase-action/);
 }
});
