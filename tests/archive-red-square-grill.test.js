'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const pins=require('../archive/public-photo-release.json').objects;
const slug='red-square-ribbed-grill-with-side-loop-grips';
const parent='reference-vintage-grill-plates-and-pans';
const site='https://cookandcollect.eu';
test('red square grill is a reference-only specimen with a reciprocal comparison route',()=>{
 const xml=fs.readFileSync('sitemap-archive.xml','utf8');
 for(const lang of ['en','fr']){
  const root=lang+'/archive/';
  const canon=site+'/'+root+slug+'.html';
  const page=fs.readFileSync(root+slug+'.html','utf8');
  const owner=fs.readFileSync(root+parent+'.html','utf8');
  assert.ok(page.includes('rel="canonical" href="'+canon+'"'));
  assert.ok(page.includes('class="archive-not-for-sale"'));
  assert.doesNotMatch(page,/"@type"\s*:\s*"Offer"/);
  assert.ok(owner.includes('href="'+slug+'.html"'));
  assert.ok(page.includes('href="'+parent+'.html"'));
  assert.equal(xml.split('<loc>'+canon+'</loc>').length,2);
  assert.equal(pins[slug].assets.length,6);
  for(const a of pins[slug].assets.filter(a=>!a.path.endsWith('-small.webp'))){
   assert.ok(page.includes(site+a.path));
   assert.ok(xml.includes('<image:loc>'+site+a.path+'</image:loc>'));
  }
 }
});
