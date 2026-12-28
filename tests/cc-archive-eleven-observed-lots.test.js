'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const rows=require('./support/cc-archive-eleven-observed-lots.json'),pins=require('../archive/public-photo-release.json').objects,site='https://cookandcollect.eu';
const read=q=>fs.readFileSync(q,'utf8'),sha=q=>crypto.createHash('sha256').update(fs.readFileSync(q)).digest('hex');
test('eleven reviewed archive groups retain media pins, bilingual owners, canonical navigation and no offers',()=>{
 const sitemap=read('sitemap-archive.xml'),main=read('sitemap.xml'),m=require('../manifest.json'),encountered=new Set();
 for(const [slug,[owner,back,category,brand,count]] of Object.entries(rows)){
  const source='archive/'+slug+'/info.json',r=JSON.parse(read(source)),pin=pins[slug];
  assert.equal(sha(source),pin.record_sha256);assert.equal(pin.assets.length,2*count);
  assert.equal(r.category,category);assert.equal(r.brand,brand);assert.equal(r.photos.length,count);assert.ok(r.archive_findings.length>=3&&!r.shop_item&&!pin.gallery_owner);
  assert.deepEqual(r.dimensions,[]);assert.doesNotMatch(read(source),/catawiki|source_url|object_id|customer|buyer_data|https?:/i);
  assert.ok(![...(m.items||[]),...(m.selection||[])].some(item=>item.id===slug));
  for(const a of pin.assets){assert.equal(sha(a.path.slice(1)),a.sha256);assert.ok(!encountered.has(a.sha256));encountered.add(a.sha256);}
  for(const p of r.photos){assert.ok(p.small&&Math.max(p.small.width,p.small.height)<=420&&Math.max(p.width,p.height)<=840&&p.small.width<p.width&&p.alt.en&&p.alt.fr);}
  for(const l of ['en','fr']){
   const other=l==='en'?'fr':'en',dir=l+'/archive/',canon=site+'/'+dir+slug+'.html',page=read(dir+slug+'.html'),hub=read(dir+'index.html'),ownerHtml=read(dir+(owner==='./'?'index.html':owner));
   assert.ok(hub.includes('href="'+slug+'.html"')&&ownerHtml.includes('href="'+slug+'.html"'));
   assert.ok(page.includes('href="'+back+'"')&&page.includes('rel="canonical" href="'+canon+'"')&&page.includes('hreflang="'+other+'" href="'+site+'/'+other+'/archive/'+slug+'.html"'));
   assert.ok(page.includes('archive-not-for-sale'));assert.doesNotMatch(page,/"@type"\s*:\s*"Offer"/);
   assert.equal(sitemap.split('<loc>'+canon+'</loc>').length,2);assert.ok(!main.includes(canon));
   for(const a of pin.assets.filter(a=>!a.path.endsWith('-small.webp')))assert.ok(sitemap.includes('<image:loc>'+site+a.path+'</image:loc>'));
  }
  assert.equal(Object.entries(pins).filter(([candidate,p])=>candidate!==slug&&p.assets.some(a=>pin.assets.some(b=>a.sha256===b.sha256))).length,0);
 }
 assert.equal(encountered.size,84);
});
test('literal marks and observed groups do not assert dimensions, original sets or dates',()=>{
 const r=slug=>require('../archive/'+slug+'/info.json');
 const blue=r('blue-le-creuset-saucepan-with-repeated-16-body-and-lid-mark'),green=r('green-yellow-le-creuset-oval-dish-with-25-base-mark'),amber=r('two-amber-pans-with-integral-handles-and-nested-profile'),fondue=r('blue-cousances-fondue-with-flared-tab-grips-and-marked-base'),grill=r('rectangular-table-grill-with-six-red-ended-pans');
 assert.match(blue.archive_findings[2].en,/does not independently prove/);assert.match(green.archive_findings[1].en,/not an independently measured dimension/);assert.equal(amber.brand,'other');assert.match(amber.archive_findings[1].en,/does not independently attribute/);assert.match(fondue.archive_findings[2].en,/not the original contents/);assert.match(grill.archive_findings[1].en,/not its original retail contents/);
});
