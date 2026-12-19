'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const pins=require('../archive/public-photo-release.json').objects;
const slugs=['blue-fondue-pot-and-ribbed-plate-on-shared-base','orange-fondue-pot-with-scalloped-ring-and-domed-cover'];
const site='https://cookandcollect.eu';
test('the fondue gallery exposes two separately documented reference configurations',()=>{
 const sitemap=fs.readFileSync('sitemap-archive.xml','utf8');
 for(const lang of ['en','fr']){
  const root=lang+'/archive/';
  const hub=fs.readFileSync(root+'index.html','utf8').split('<section class="archive-category-card" id="archive-fondue-sets"')[1].split('</section>')[0];
  for(const slug of slugs){
   const canon=site+'/'+root+slug+'.html';
   const page=fs.readFileSync(root+slug+'.html','utf8');
   assert.ok(hub.includes('href="'+slug+'.html"'));
   assert.ok(page.includes('href="./#archive-fondue-sets"'));
   assert.ok(page.includes('rel="canonical" href="'+canon+'"'));
   assert.ok(page.includes('class="archive-not-for-sale"'));
   assert.doesNotMatch(page,/"@type"\s*:\s*"Offer"/);
   assert.equal(sitemap.split('<loc>'+canon+'</loc>').length,2);
   assert.equal(pins[slug].assets.length,6);
   for(const a of pins[slug].assets.filter(a=>!a.path.endsWith('-small.webp'))){
    assert.ok(page.includes(site+a.path));
    assert.ok(sitemap.includes('<image:loc>'+site+a.path+'</image:loc>'));
   }
  }
 }
});
