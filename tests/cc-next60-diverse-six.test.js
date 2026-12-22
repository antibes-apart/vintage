'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const pins=require('../archive/public-photo-release.json').objects,site='https://cookandcollect.eu';
const rows=require('./support/cc-next60-diverse-six.json');
const read=q=>fs.readFileSync(q,'utf8'),sha=q=>crypto.createHash('sha256').update(fs.readFileSync(q)).digest('hex');
test('six distinct copper, ceramic and champagne archive references preserve exact media, canonical owners and no commercial overlap',()=>{
 const sitemap=read('sitemap-archive.xml'),main=read('sitemap.xml'),manifest=require('../manifest.json'),encountered=new Set();
 for(const [slug,[owner,,count,category]] of Object.entries(rows)){
  const pin=pins[slug],source='archive/'+slug+'/info.json',r=JSON.parse(read(source));
  assert.equal(sha(source),pin.record_sha256);assert.equal(pin.assets.length,count*2);
  assert.doesNotMatch(read(source),/catawiki|source_url|object_id|customer|buyer_data|https?:/i);
  assert.ok(!r.shop_item&&r.archive_findings.length>=2);
  assert.ok(!pin.gallery_owner);assert.equal(r.photos.length,count);assert.equal(r.category,category);
  assert.ok(![...(manifest.items||[]),...(manifest.selection||[])].some(item=>item.id===slug));
  for(const a of pin.assets){
   assert.equal(sha(a.path.slice(1)),a.sha256);
   assert.ok(!encountered.has(a.sha256));encountered.add(a.sha256);
  }
  for(const photo of r.photos){
   assert.ok(photo.small&&Math.max(photo.small.width,photo.small.height)<=420&&Math.max(photo.width,photo.height)<=840);
   assert.ok(photo.small.width<photo.width&&photo.alt.en&&photo.alt.fr);
  }
  for(const l of ['en','fr']){
   const other=l==='en'?'fr':'en',dir=l+'/archive/',canon=site+'/'+dir+slug+'.html';
   const page=read(dir+slug+'.html'),hub=read(dir+'index.html');
   assert.equal(hub.split('href="'+slug+'.html"').length,2);
   assert.ok(page.includes('href="'+owner+'"'));
   assert.ok(page.includes('rel="canonical" href="'+canon+'"')&&page.includes('hreflang="'+other+'" href="'+site+'/'+other+'/archive/'+slug+'.html"'));
   assert.ok(page.includes('archive-not-for-sale'));assert.doesNotMatch(page,/"@type"\s*:\s*"Offer"/);
   assert.equal(sitemap.split('<loc>'+canon+'</loc>').length,2);assert.ok(!main.includes(canon));
   for(const a of pin.assets.filter(a=>!a.path.endsWith('-small.webp')))assert.ok(sitemap.includes('<image:loc>'+site+a.path+'</image:loc>'));
  }
  const exactSources=Object.entries(pins).filter(([candidate,p])=>candidate!==slug&&p.assets.some(a=>pin.assets.some(b=>a.sha256===b.sha256)));
  assert.equal(exactSources.length,0);
 }
 assert.equal(encountered.size,48);
});