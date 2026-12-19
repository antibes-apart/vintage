'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const pins=require('../archive/public-photo-release.json').objects,site='https://cookandcollect.eu';
const rows=require('./support/n01-cohort.json');
const read=q=>fs.readFileSync(q,'utf8'),sha=q=>crypto.createHash('sha256').update(fs.readFileSync(q)).digest('hex');
test('N01 keeps ten photographic objects off the commercial catalogue with exact bilingual owners',()=>{
 const sitemap=read('sitemap-archive.xml'), encountered=new Set();
 for(const [slug,[owner]] of Object.entries(rows)){
  const pin=pins[slug], source='archive/'+slug+'/info.json',r=JSON.parse(read(source));
  assert.equal(sha(source),pin.record_sha256);assert.equal(pin.assets.length,6);
  assert.doesNotMatch(read(source),/catawiki|source_url|object_id|customer|buyer_data|https?:/i);
  assert.ok(!r.shop_item&&r.archive_findings.length>=2);
  for(const a of pin.assets){
   assert.equal(sha(a.path.slice(1)),a.sha256);
   assert.ok(!encountered.has(a.sha256));encountered.add(a.sha256);
  }
  for(const photo of r.photos){
   assert.ok(photo.small && photo.small.width < photo.width);
   assert.ok(photo.alt.en && photo.alt.fr);
  }
  for(const l of ['en','fr']){
   const other=l==='en'?'fr':'en',dir=l+'/archive/',canon=site+'/'+dir+slug+'.html';
   const page=read(dir+slug+'.html'), hub=read(dir+(owner.startsWith('./')?'index.html':owner));
   assert.ok(hub.includes('href="'+slug+'.html"')&&page.includes('href="'+owner+'"'));
   assert.ok(page.includes('rel="canonical" href="'+canon+'"')&&
       page.includes('hreflang="'+other+'" href="'+site+'/'+other+'/archive/'+slug+'.html"'));
   assert.ok(page.includes('archive-not-for-sale'));assert.doesNotMatch(page,/"@type"\s*:\s*"Offer"/);
   assert.equal(sitemap.split('<loc>'+canon+'</loc>').length,2);
   for(const a of pin.assets.filter(a=>!a.path.endsWith('-small.webp')))assert.ok(sitemap.includes('<image:loc>'+site+a.path+'</image:loc>'));
  }
 }
 assert.equal(encountered.size,60);
});

