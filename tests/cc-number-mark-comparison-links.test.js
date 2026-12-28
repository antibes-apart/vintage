'use strict';
const fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict'), test = require('node:test');
const {createHash} = require('node:crypto');
const {loadLinks} = require('../scripts/pseo/archive-release/specimen-comparison-links.cjs');
const archive = path.join(__dirname, '../archive');
const root = path.join(__dirname,'..');
const read = f => fs.readFileSync(path.join(root,f),'utf8');
const links = require('../archive/specimen-comparison-links.json').links;
const pins = require('../archive/public-photo-release.json').objects;
const comparisons = new Map(require('../archive/comparisons.json').groups.map(x => [x.owner,x]));
const rows = [
  ['four-orange-long-handled-pans-with-repeated-16-marks','archive-frying-pans','cc-frying-pan-base-compare',0],
  ['oval-amber-cocotte-with-cousances-12-lid-mark','archive-cocottes','cc-cocotte-lid-compare',1],
  ['red-round-cousances-cocotte-with-ring-base-and-26-lid','archive-cocottes','cc-cocotte-lid-compare',1],
  ['tan-oval-cocotte-with-repeated-33-body-and-lid-marks','archive-cocottes','cc-cocotte-lid-compare',1],
];
for (const [slug, owner, anchor, finding] of rows) {
  test(slug + ': bilingual comparison is reciprocal and pin-scoped', () => {
    const sourcePath = 'archive/'+slug+'/info.json';
    const bytes=fs.readFileSync(path.join(root,sourcePath));
    const obj=JSON.parse(bytes);
    const pin=pins[slug], row=links.find(x=>x.specimen===slug&&x.owner===owner);
    assert.ok(row);
    assert.equal(row.evidenceFinding,finding);
    assert.ok(obj.archive_findings[finding]);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sourceSha256);
    assert.equal(row.sourceSha256,pin.record_sha256);
    assert.ok(!pin.gallery_owner&&!obj.shop_item);
    const route='reference-'+owner+'.html';
    for (const locale of ['en','fr']) {
      const source=locale+'/archive/'+slug+'.html';
      const target=locale+'/archive/'+route;
      const canonical='https://cookandcollect.eu/'+source;
      const origin=read(source), destination=read(target);
      assert.ok(origin.includes('rel="canonical" href="'+canonical+'"'));
      assert.ok(origin.includes('href="'+route+'#'+anchor+'"'));
      const section=origin.match(/<section class="archive-section archive-contextual-comparison"[\s\S]+?<\/section>/)[0];
      assert.ok(section.includes('href="'+route+'#'+anchor+'"'));
      assert.ok(section.includes(row.context[locale]));
      assert.ok(destination.includes('id="'+anchor+'"'));
      assert.ok(destination.includes('href="'+slug+'.html"'));
      assert.ok(origin.includes('archive-not-for-sale'));
      assert.doesNotMatch(origin,/"@type"\s*:\s*"Offer"/);
      assert.equal(read('sitemap-archive.xml').split('<loc>'+canonical+'</loc>').length,2);
      assert.ok(!read('sitemap.xml').includes(canonical));
    }
    const theme={id:owner, objects:[obj], landing:{route}};
    assert.equal(loadLinks(archive,[theme],comparisons,pins).get(slug).length,1);
    assert.equal(loadLinks(archive,[theme],comparisons,{...pins,[slug]:{...pin,record_sha256:'0'.repeat(64)}}).has(slug),false);
    assert.equal(loadLinks(archive,[theme],comparisons,{...pins,[slug]:{...pin,gallery_owner:owner}}).has(slug),false);
    assert.equal(loadLinks(archive,[{...theme,objects:[]}],comparisons,pins).has(slug),false);
  });
}
