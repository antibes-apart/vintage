'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const cfg=require('../archive/comparisons.json');
const read=f=>fs.readFileSync(f,'utf8');
const route='/nl/guides/cousances-doufeu.html';
const sectionId='doufeu-kenmerken-op-fotos';
test('the existing Dutch Doufeu guide reuses exact released reference photographs and no new canonical',()=>{
 const html=read(route.slice(1)),region=html.split('id="'+sectionId+'"')[1]?.split('</section>')[0];
 assert.ok(region,'Dutch evidence section is present in build');
 assert.match(html,/<html lang="nl">/);
 assert.equal((html.match(/<link rel="canonical"/g)||[]).length,1);
 assert.ok(html.includes('https://cookandcollect.eu'+route));
 assert.doesNotMatch(html,/<link[^>]+hreflang=/,'No equivalent translated guide exists');
 const pins=cfg.groups.find(g=>g.id==='cc-cocotte-lid-compare').cards.at(-1).views;
 assert.equal(pins.length,3);
 assert.equal((region.match(/<img /g)||[]).length,3);
 for(const p of pins){
  const bytes=fs.readFileSync(p.path.slice(1));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256);
  assert.ok(region.includes('src="'+p.path+'" width="'+p.width+'" height="'+p.height+'"'));
 }
 assert.match(region,/referentiestuk, niet te koop/);
 assert.match(region,/INT\. PATENT, 22 en MADE IN FRANCE/);
 assert.match(region,/COUSANCES, 22 en MADE IN FRANCE/);
 assert.match(region,/Twee gelijke nummers bewijzen niet/);
 assert.match(region,/geen patentnummer/);
 assert.doesNotMatch(region,/\b(?:19|20)[0-9]{2}\b|€|in_stock|<form|<button/);
 for(const [owner,fragment] of [['en/archive/reference-archive-cocottes.html','cc-cocotte-lid-compare'],['en/guides/european-enamelled-cast-iron-makers.html','cc-cocotte-number-locations']]){
  assert.ok(region.includes('/'+owner+'#'+fragment));
  assert.equal(read(owner).split('id="'+fragment+'"').length,2,'Exact unique comparison anchor on canonical owner');
 }
 for(const p of ['nl/guides/vintage-le-creuset-braadpan-markeringen.html','nl/guides/vervangend-deksel-gietijzeren-braadpan-opmeten.html']){
  assert.ok(region.includes('href="/'+p+'"'));
  assert.ok(fs.existsSync(p));
 }
 for(const l of ['en','fr'])assert.ok(read(l+'/guides/index.html').includes('href="../../nl/guides/cousances-doufeu.html"'));
});