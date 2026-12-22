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
  const dating=read(l+'/guides/le-creuset-dating-guide.html');
  assert.equal(dating.split('../'+m.guide+'#'+m.anchor).length,2);
  assert.equal(dating.split('id="cc-dating-letter-e"').length,2);
  const answer=dating.split('id="cc-dating-letter-e"')[1].split('</aside>')[0];
  assert.ok(answer.includes('../archive/'+m.specimen+'.html'));
  for(const n of [2,3,4,5])assert.equal(answer.split('../../img/archive-specimens/'+m.specimen+'/view-'+n+'.webp').length,2);
  assert.match(answer,l==='en'?/28–29 cm long and 23 cm wide/:/28 à 29 cm en longueur et 23 cm en largeur/);
  assert.match(answer,l==='en'?/not a factory size chart or a lid-fit test/:/non un tableau de tailles constructeur ou un test de compatibilité/);
  assert.doesNotMatch(answer,/<img|<script|Offer/);
  assert.equal(sitemap.split('<loc>'+canon+'</loc>').length,2);assert.ok(!main.includes(canon));
 }
});

test('direct Dating Guide E answer preserves component boundaries and adds no image or script load',()=>{
 for(const l of ['en','fr']){
  const html=m.renderDating(l,x=>x);
  assert.equal((html.match(/<h3 /g)||[]).length,1);
  assert.match(html,l==='en'?/E appears with LE CREUSET under the detached lid/:/le E apparaît avec LE CREUSET sous le couvercle séparé/);
  assert.match(html,l==='en'?/not clear enough to read as E/:/pas assez lisible pour confirmer un E/);
  assert.match(html,l==='en'?/do not establish original pairing/:/ne prouvent pas l’association d’origine/);
  assert.equal((html.match(/view-[2345]\.webp/g)||[]).length,4);
  assert.doesNotMatch(html,/<img|<script|Offer/);
 }
});
