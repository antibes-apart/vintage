'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const m=require('../scripts/pseo/archive-release/cocotte-letter-e.cjs');
const read=f=>fs.readFileSync(f,'utf8');
test('E specimen uses exactly pinned archive-only image evidence and reciprocal existing numeric routes',()=>{
 assert.equal(m.evidence(process.cwd()),true);
 assert.equal(m.pairedEvidence(process.cwd()),true);assert.equal(m.pairedEvidence(process.cwd(),()=>Buffer.from('changed photo')),false);
 assert.equal(m.evidence(process.cwd(),()=>Buffer.from('changed photo')),false);
 const src='archive/'+m.specimen+'/info.json',r=JSON.parse(read(src));
 assert.equal(r.brand,'other');assert.equal(r.category,'Cocottes');assert.equal(r.photos.length,5);
 assert.equal(m.pin.assets.length,10);
 assert.doesNotMatch(read(src),/catawiki|source_url|object_id|customer|buyer_data|https?:/i);
 assert.ok(r.archive_findings.some(x=>x.en.includes('E and LE CREUSET')&&x.en.includes('do not establish original factory pairing')));
 assert.ok(r.archive_findings.some(x=>x.en.includes('28–29 cm')&&x.en.includes('photo-based approximations')));
 const sitemap=read('sitemap-archive.xml'),main=read('sitemap.xml'),manifest=require('../manifest.json');
 assert.ok(![...manifest.items,...manifest.selection].some(x=>x.id===m.specimen));
 for(const l of ['en','fr']){
  const other=l==='en'?'fr':'en',route=l+'/archive/'+m.specimen+'.html',canon='https://cookandcollect.eu/'+route;
  const page=read(route),g=read(l+'/'+m.guide),block=g.split('id="'+m.anchor+'"')[1]?.split('</section>')[0];
  assert.ok(block);assert.equal((block.match(/<img /g)||[]).length,1);assert.match(block,/LE CREUSET/);assert.match(block,l==='en'?/G in the circular mark.*G with LE CREUSET/:/G dans le marquage circulaire.*G avec LE CREUSET/);
  assert.ok(block.includes('../collection/'+m.pairedOwner+'.html'));
  for(const [file,h] of m.pairedPins)assert.equal(createHash('sha256').update(fs.readFileSync('items/'+m.pairedOwner+'/'+file)).digest('hex'),h);
  assert.ok(block.includes('../../img/archive-specimens/'+m.specimen+'/view-2-small.webp'));
  assert.ok(block.includes('../archive/'+m.specimen+'.html'));
  assert.ok(page.includes('rel="canonical" href="'+canon+'"')&&page.includes('hreflang="'+other+'" href="https://cookandcollect.eu/'+other+'/archive/'+m.specimen+'.html"'));
  assert.match(page,/archive-not-for-sale/);assert.doesNotMatch(page,/"@type"\s*:\s*"Offer"/);
  assert.equal(page.split('../'+m.guide+'#'+m.anchor).length,2);
  assert.equal(read(l+'/guides/le-creuset-dating-guide.html').split('../'+m.guide+'#'+m.anchor).length,2);
  assert.equal(sitemap.split('<loc>'+canon+'</loc>').length,2);assert.ok(!main.includes(canon));
 }
});