'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const pins=require('../archive/public-photo-release.json').objects;
const site='https://cookandcollect.eu';
const coffee='coffee-service-with-yellow-floral-bands';
const warmer='red-oval-table-warmer-with-removable-scrollwork-top';
const floral='pale-floral-tea-and-coffee-service-group-46731a13a1';
const kettle='round-green-kettle-with-raised-metal-tone-handle-9d4a1177b3';
test('recovered archive specimens expose scoped links and photos, never a specimen offer',()=>{
 const xml=fs.readFileSync('sitemap-archive.xml','utf8');
 for(const lang of ['fr','en']){
  const start=lang+'/archive/';
  const get=route=>fs.readFileSync(start+route+'.html','utf8');
  for(const slug of [coffee,warmer]){
   const html=get(slug);
   const canonical=site+'/'+start+slug+'.html';
   assert.equal(xml.split('<loc>'+canonical+'</loc>').length,2);
   assert.ok(get('index').includes('href="'+slug+'.html"'));
   assert.ok(html.includes('rel="canonical" href="'+canonical+'"'));
   assert.ok(html.includes('class="archive-not-for-sale"'));
   assert.doesNotMatch(html,/"@type"\s*:\s*"Offer"|https?:\/\/[^/" ]*catawiki\./);
   for(const a of pins[slug].assets.filter(a=>!a.path.endsWith('-small.webp'))){
    assert.ok(html.includes(site+a.path));
    assert.ok(xml.includes('<image:loc>'+site+a.path+'</image:loc>'));
   }
  }
  assert.ok(get(coffee).includes('href="'+floral+'.html"'));
  assert.ok(get(floral).includes('href="'+coffee+'.html"'));
  assert.ok(!get(kettle).includes('href="'+coffee+'.html"'));
  assert.ok(get(warmer).includes('href="reference-vintage-table-food-warmers.html"'));
  assert.ok(get('reference-vintage-table-food-warmers').includes('href="'+warmer+'.html"'));
 }
});
