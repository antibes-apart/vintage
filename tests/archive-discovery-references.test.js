'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{test}=require('node:test');
const {objects:pins}=require('../archive/public-photo-release.json');
const {loadLinks}=require('../scripts/pseo/archive-release/specimen-comparison-links.cjs');
const block=require('../archive/comparisons.json').groups.find(b=>b.id==='cc-pommery-bucket-basin');
const specs=block.cards.slice(1).map(c=>c.specimen);
test('outside-owner backlinks need typed canonical record plus exact pictured view; never a house edge',()=>{
 const themes=[{id:block.owner,objects:[]}],canonical=specs.map(s=>require('../archive/'+s+'/info.json'));
 const get=(b,c=canonical)=>loadLinks(path.resolve('archive'),themes,new Map([[block.owner,b]]),pins,c);
 assert.equal(get(block).size,3);
 assert.equal(get(block,[]).size,0);
 const altered=structuredClone(block);
 altered.cards[1].views[0].sha256='f'.repeat(64);
 assert.ok(!get(altered).has(specs[0]));
 assert.ok(!get(block,[{...canonical[0],category:'Other'},...canonical.slice(1)]).has(specs[0]));
});
for(const l of ['en','fr'])test(l+' existing archive has unique lazy Other images and exact Champagne backlinks',()=>{
 const read=f=>fs.readFileSync(l+'/archive/'+f,'utf8');
 const h=read('index.html');
 const drawer=h.match(/<details id="cc-other-photo-directory">[\s\S]+?<\/details>/)[0];
 assert.equal((drawer.match(/loading="lazy"/g)||[]).length,7);
 for(const [,s] of drawer.matchAll(/href="([a-z0-9-]+)\.html"/g)){
  // The graph-owned spout family also previews the green kettle in its category card.
  const preview=s==='round-green-kettle-with-raised-metal-tone-handle-9d4a1177b3';
  assert.equal(h.split('href="'+s+'.html"').length,preview?3:2);
 }
 for(const s of specs)assert.equal(read(s+'.html').split('href="index.html#cc-pommery-bucket-basin"').length,2);
 assert.ok(!read('black-flared-cooler-with-gold-tone-interior-and-raised-loop-d467b8ba57.html').includes('href="index.html#cc-pommery-bucket-basin"'));
 for(const marker of ['cc-pommery-bucket-basin','cc-decorated-ware','cc-serving-sets','cc-nested-storage'])assert.ok(h.includes('id="'+marker+'"'));
});
