'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const rows=require('./support/cc-archive-three-observed-lots.json'),pins=require('../archive/public-photo-release.json').objects,site='https://cookandcollect.eu';
const read=q=>fs.readFileSync(q,'utf8'),sha=q=>crypto.createHash('sha256').update(fs.readFileSync(q)).digest('hex');
test('three distinct observed archive lots have reviewed media, bilingual owning navigation and no offers',()=>{
 const sitemap=read('sitemap-archive.xml'),main=read('sitemap.xml'),m=require('../manifest.json'),encountered=new Set();
 for(const [slug,[owner,back,,category,brand]] of Object.entries(rows)){
  const source='archive/'+slug+'/info.json',r=JSON.parse(read(source)),pin=pins[slug];
  assert.equal(sha(source),pin.record_sha256);assert.equal(pin.assets.length,8);
  assert.equal(r.category,category);assert.equal(r.brand,brand);assert.equal(r.photos.length,4);assert.ok(r.archive_findings.length>=3&&!r.shop_item&&!pin.gallery_owner);
  assert.doesNotMatch(read(source),/catawiki|source_url|object_id|customer|buyer_data|https?:/i);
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
 assert.equal(encountered.size,24);
});
test('group is one archive owner; repeated number stays a literal clue not a date or size assertion',()=>{
 const group=require('../archive/five-round-handled-dishes-with-18-and-22-base-marks/info.json'),grey=require('../archive/grey-round-cousances-cocotte-with-ribbed-base-and-24-lid/info.json'),white=require('../archive/white-blue-medallion-lidded-fondue-pot/info.json');
 assert.match(group.archive_findings[0].en,/not as five separate archive lots/);assert.match(group.archive_findings[2].en,/does not establish one manufacturer/);
 assert.match(grey.archive_findings[1].en,/COUSANCES, 24 and MADE IN FRANCE/);assert.match(grey.archive_findings[2].en,/does not establish measured diameter, manufacture year/);
 assert.equal(white.brand,'other');assert.match(white.archive_findings[1].en,/manufacturer attribution are not asserted/);
 assert.deepEqual(group.dimensions,[]);assert.deepEqual(grey.dimensions,[]);assert.deepEqual(white.dimensions,[]);
});
