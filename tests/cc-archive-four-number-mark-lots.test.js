'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const rows=require('./support/cc-archive-four-number-mark-lots.json'),pins=require('../archive/public-photo-release.json').objects,site='https://cookandcollect.eu';
const read=q=>fs.readFileSync(q,'utf8'),sha=q=>crypto.createHash('sha256').update(fs.readFileSync(q)).digest('hex');
test('four distinct observed archive lots have reviewed media, bilingual owning navigation and no offers',()=>{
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
 assert.equal(encountered.size,32);
});
test('co-present group, duplicate number and lid-only brand mark are scoped observations',()=>{
 const group=require('../archive/four-orange-long-handled-pans-with-repeated-16-marks/info.json'),tan=require('../archive/tan-oval-cocotte-with-repeated-33-body-and-lid-marks/info.json'),red=require('../archive/red-round-cousances-cocotte-with-ring-base-and-26-lid/info.json'),amber=require('../archive/oval-amber-cocotte-with-cousances-12-lid-mark/info.json');
 assert.match(group.archive_findings[2].en,/one archive group/);assert.match(group.archive_findings[2].en,/does not establish a measured diameter/);
 assert.equal(tan.brand,'other');assert.match(tan.archive_findings[1].en,/not transcribed as a confirmed maker/);assert.match(tan.archive_findings[2].en,/not proof of measured diameter/);
 assert.match(red.archive_findings[1].en,/COUSANCES, 26 and MADE IN FRANCE/);assert.match(red.archive_findings[2].en,/establish neither measured size/);
 assert.equal(amber.brand,'other');assert.match(amber.archive_findings[1].en,/lid mark is not asserted as a body mark/);assert.match(amber.archive_findings[2].en,/not a capacity/);
 for(const r of [group,tan,red,amber])assert.deepEqual(r.dimensions,[]);
});
