'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const pins=require('../archive/public-photo-release.json').objects;
const slugs={
 'red-floral-round-plates-with-pointed-serving-dish':'reference-archive-baking-serving-dishes.html',
 'pale-saucepan-with-dark-handle-and-opposed-rim-lips':'./#archive-saucepans',
 'yellow-oval-oven-dish-with-dark-underside-and-no-projecting-grips':'reference-archive-baking-serving-dishes.html',
 'green-rounded-cocotte-with-recessed-knobless-lid':'reference-archive-cocottes.html',
 'pair-of-dark-table-mills-with-different-undersides':'./'
};
const read=q=>fs.readFileSync(q,'utf8'),site='https://cookandcollect.eu',hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('five independently reviewed first-party specimens stay on their FR/EN archive-only canonicals',()=>{
 const sitemap=read('sitemap-archive.xml');
 for(const [slug,owner] of Object.entries(slugs)){
  const pin=pins[slug],source='archive/'+slug+'/info.json';
  assert.equal(pin.record_sha256,hash(source));assert.equal(pin.assets.length,6);
  assert.doesNotMatch(read(source),/catawiki|source_url|object_id|customer|buyer_data|https?:/i);
  for(const a of pin.assets)assert.equal(hash(a.path.slice(1)),a.sha256);
  for(const l of ['en','fr']){
   const dir=l+'/archive/',route=dir+slug+'.html',canon=site+'/'+route;
   const page=read(route),h=read(dir+(owner.startsWith('./')?'index.html':owner));
   assert.ok(h.includes('href="'+slug+'.html"'),slug+' absent from exact owner');
   assert.ok(page.includes('href="'+owner+'"'));
   assert.ok(page.includes('rel="canonical" href="'+canon+'"'));
   assert.ok(page.includes('hreflang="'+(l==='fr'?'en':'fr')+'" href="'+site+'/'+(l==='fr'?'en':'fr')+'/archive/'+slug+'.html"'));
   assert.ok(page.includes('archive-not-for-sale'));
   assert.doesNotMatch(page,/"@type"\s*:\s*"Offer"/);
   assert.equal(sitemap.split('<loc>'+canon+'</loc>').length,2);
   for(const a of pin.assets.filter(a=>!a.path.endsWith('-small.webp')))assert.ok(sitemap.includes('<image:loc>'+site+a.path+'</image:loc>'));
  }
 }
});
