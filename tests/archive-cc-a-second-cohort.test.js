'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const pins=require('../archive/public-photo-release.json').objects;
const rows={
 'two-green-openwork-pieces-with-a-handle-and-an-oval-ring':'./',
 'square-decorated-panels-in-different-metal-frames':'./',
 'tall-black-pouring-vessel-with-separate-round-inserts':'./',
 'three-yellow-lidded-dishes-with-stem-shaped-grips':'reference-archive-baking-serving-dishes.html',
 'pale-dotted-bowl-with-an-open-ended-handle':'./'
};
const read=q=>fs.readFileSync(q,'utf8'),site='https://cookandcollect.eu',hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('the expanded source cohort renders its five exact reference-only owners in French and English',()=>{
 const sitemap=read('sitemap-archive.xml');
 for(const [slug,owner] of Object.entries(rows)){
  const pin=pins[slug],source='archive/'+slug+'/info.json';
  assert.equal(pin.record_sha256,hash(source));assert.equal(pin.assets.length,6);
  assert.doesNotMatch(read(source),/catawiki|source_url|object_id|customer|buyer_data|https?:/i);
  for(const a of pin.assets)assert.equal(hash(a.path.slice(1)),a.sha256);
  for(const l of ['en','fr']){
   const dir=l+'/archive/',route=dir+slug+'.html',canon=site+'/'+route;
   const page=read(route),h=read(dir+(owner==='./'?'index.html':owner));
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
