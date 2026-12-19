'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const pins=require('../archive/public-photo-release.json').objects,site='https://cookandcollect.eu';
const rows={
 'reflective-ring-handled-cooler-with-two-round-rests':['./',3],
 'floral-accessory-group-with-framed-panel-and-removable-top':['./',4],
 'lidded-saucepan-group-on-a-slotted-rack':['./#archive-saucepans',4],
 'grill-plate-with-curved-ribs-and-end-channel':['reference-vintage-grill-plates-and-pans.html',3],
 'rounded-pale-vessel-with-red-brown-decoration-and-base-mark':['./',3]
};
const read=q=>fs.readFileSync(q,'utf8'),sha=q=>crypto.createHash('sha256').update(fs.readFileSync(q)).digest('hex');
test('the third reviewed archive cohort keeps five photographic objects off the commercial catalogue with exact bilingual owners',()=>{
 const sitemap=read('sitemap-archive.xml'), encountered=new Set();
 for(const [slug,[owner,views]] of Object.entries(rows)){
  const pin=pins[slug], source='archive/'+slug+'/info.json',r=JSON.parse(read(source));
  assert.equal(sha(source),pin.record_sha256);assert.equal(pin.assets.length,2*views);
  assert.doesNotMatch(read(source),/catawiki|source_url|object_id|customer|buyer_data|https?:/i);
  assert.ok(!r.shop_item&&r.archive_findings.length>=2);
  for(const a of pin.assets){
   assert.equal(sha(a.path.slice(1)),a.sha256);
   assert.ok(!encountered.has(a.sha256));encountered.add(a.sha256);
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
 assert.equal(encountered.size,34);
});

