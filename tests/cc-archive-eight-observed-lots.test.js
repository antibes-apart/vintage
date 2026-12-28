'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const rows=require('./support/cc-archive-eight-observed-lots.json'),pins=require('../archive/public-photo-release.json').objects,site='https://cookandcollect.eu';
const read=q=>fs.readFileSync(q,'utf8'),sha=q=>crypto.createHash('sha256').update(fs.readFileSync(q)).digest('hex');
test('eight reviewed archive groups retain media pins, bilingual owners, canonical navigation and no offers',()=>{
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
 assert.equal(encountered.size,68);
});

test('literal marks distinguish bodies, lids and co-photographed groups without claiming compatibility or provenance beyond the images',()=>{
 const r=slug=>require('../archive/'+slug+'/info.json');
 const g=r('speckled-grey-cocotte-with-red-knob-and-cousances-24-lid'),n=r('blue-oval-cocotte-with-nomar-paul-bocuse-and-29-lid'),d=r('cream-rectangular-le-creuset-dish-with-40-base-mark'),a=r('amber-le-creuset-cocotte-with-wide-bridge-lid-and-23-mark'),w=r('white-blue-floral-saucepan-and-pan-with-23-creuset-lid'),t=r('tan-ringed-cocotte-oval-24-dish-and-sailboat-trivet');
 assert.equal(g.brand,'other');assert.match(g.archive_findings[2].en,/does not establish a body attribution/);
 assert.match(n.archive_findings[2].en,/29.*L’AUTOMIJOTEUR/);assert.match(n.archive_findings[1].en,/not as evidence of a design contract/);
 assert.match(d.archive_findings[1].en,/40.*not an independently measured length/);assert.match(a.archive_findings[2].en,/without proving dimensions, designer/);
 assert.equal(w.brand,'other');assert.match(w.archive_findings[1].en,/not automatically to both vessels/);assert.match(t.archive_findings[2].en,/does not establish a common manufacturer/);
});
