'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{test}=require('node:test');
const {enrich,verifyForStage}=require('../scripts/pseo/archive-release/gallery-image-sitemap.cjs');
const {objects:pins}=require('../archive/public-photo-release.json');
test('archive owner photos are exact, bilingual, idempotent and do not create pages',()=>{
 const xml=fs.readFileSync('sitemap-archive.xml','utf8');
 const images=[...xml.matchAll(/<image:loc>([^<]+\/gallery-[^<]+)<\/image:loc>/g)].map(m=>m[1]);
 assert.equal(new Set(images).size,70);
 for(const url of new Set(images))assert.equal(images.filter(i=>i===url).length,2);
 assert.doesNotMatch(xml,/<loc>[^<]+\/gallery-/);
 assert.equal(enrich('.',xml,pins),xml);
 assert.doesNotThrow(()=>verifyForStage('.',xml,pins));
 const first=images[0];
 assert.throws(()=>verifyForStage('.',xml.replace('<image:loc>'+first,'<image:loc>'+first+'?x=1'),pins),/exact staged bilingual/);
 const removal=xml.replace('<loc>https://cookandcollect.eu/fr/archive/</loc>','<loc>https://cookandcollect.eu/fr/archive/fake.html</loc>');
 assert.throws(()=>verifyForStage('.',removal,pins),/exact staged bilingual/);
});
