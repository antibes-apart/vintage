'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),test=require('node:test');
const {createHash}=require('node:crypto');
const slug='rounded-amber-cocotte-with-brown-transition-and-pale-interior';
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const owner=require('../archive/'+slug+'/info.json');
const pins=require('../archive/public-photo-release.json').objects;
const marks=require('../scripts/pseo/archive-release/mark-photo-provenance.cjs');
const surfaces=require('../scripts/pseo/archive-release/archive-surface-views.json');
const root=path.resolve('.');
test('Only the existing owner is enriched, through exact mark and surface photo pins',()=>{
 assert.equal(owner.slug,slug);
 assert.equal(owner.brand,'other'); // No Nomar enum expansion or inferred Staub attribution.
 assert.equal(owner.shop_item,undefined);
 assert.equal(owner.photos.length,5);
 assert.equal(owner.date_published,'2026-12-19');
 assert.equal(hash(`archive/${slug}/info.json`),pins[slug].record_sha256);
 const surface=surfaces.rows.find(x=>x.specimen===slug);
 assert.equal(surface.recordSha256,pins[slug].record_sha256);
 assert.equal(pins[slug].assets.length,10);
 for(const a of pins[slug].assets) assert.equal(hash(a.path.slice(1)),a.sha256);
 assert.deepEqual(owner.markings.map(x=>[x.text,x.where.en,x.where.fr]),[['20','Underside','Dessous'],['nomar','Underside','Dessous'],['FRANCE','Underside','Dessous']]);
 const rows=marks.select({records:[owner],pins,linked:new Set(),sourceDir:path.join(root,'archive'),outRoot:root});
 assert.deepEqual(rows.map(x=>x.role).sort(),['country-word','literal-number','part-name']);
 assert.ok(rows.every(x=>x.full.endsWith('/view-4.webp')));
});
test('Bilingual reference routes show the literal maker mark and smooth lid, never an offer',()=>{
 for(const lang of ['en','fr']){
  const html=fs.readFileSync(`${lang}/archive/${slug}.html`,'utf8');
  assert.match(html,/20 \/ nomar \/ FRANCE/);
  assert.match(html,/archive-not-for-sale/);
  assert.doesNotMatch(html,/"@type"\s*:\s*"Offer"/);
  assert.match(html,/view-4.webp/);
  assert.match(html,/view-5.webp/);
  assert.ok(html.includes('https://cookandcollect.eu/'+lang+'/archive/'+slug+'.html'));
 }
 const guide=fs.readFileSync('fr/guides/cocotte-nomar-identification.html','utf8');
 assert.match(guide,/nombre 20 ne constitue pas une mesure vérifiée/);
 assert.ok(guide.includes('/fr/archive/'+slug+'.html'));
});
