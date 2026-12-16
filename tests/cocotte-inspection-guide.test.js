'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const pins=require('../scripts/pseo/cocotte-inspection-pins.json');
const {render,resolve}=require('../scripts/pseo/cocotte-inspection-guide.cjs');
const root=path.resolve(__dirname,'..');
const file='vintage-cocotte-photo-checklist.html';
const domain='https://cookandcollect.eu';
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('inspection guide fails closed on uncertain or invalid photo references',()=>{
  assert.equal(resolve(root).size,5);
  for(const mutate of [
    p=>delete p.LC5,p=>p.INVALID=p.N3,p=>p.N6={...p.B2},
    p=>p.LC5.photoSha256='0'.repeat(64),p=>p.N6.recordSha256='0'.repeat(64),
    p=>p.B2.specimen='../../test',p=>p.B3.alt.fr=''
  ]) {
    const draft=structuredClone(pins); mutate(draft);
    assert.throws(()=>render(root,'en',draft),/condition-guide|Condition-guide/);
  }
  assert.throws(()=>render(root,'de'),/Unsupported/);
});
for(const [lang,alternate] of [['fr','en'],['en','fr']]) {
  test(lang+' condition guide has exact locale, unique crawlable registration and archive destinations',()=>{
    const route=`/${lang}/guides/${file}`, html=read(route.slice(1));
    assert.match(html,new RegExp(`<html lang="${lang}">`));
    assert.ok(html.includes(`rel="canonical" href="${domain+route}"`));
    assert.ok(html.includes(`rel="alternate" hreflang="${alternate}" href="${domain}/${alternate}/guides/${file}"`));
    assert.doesNotMatch(html,/\{\{\w+\}\}|<meta name="robots"[^>]+noindex|application\/ld\+json">[^<]*"@type":"Product"/i);
    for(const z of ['interior','rim','base','lid']) assert.equal(html.split(`id="photo-${z}"`).length,2);
    assert.ok(read(`${lang}/guides/index.html`).includes(`href="${file}"`));
    assert.equal(read('sitemap.xml').split(`<loc>${domain+route}</loc>`).length,2);
    assert.ok(!read('sitemap-archive.xml').includes(route));
    for (const {specimen,url} of resolve(root).values()) {
      assert.ok(html.includes(`src="${url}"`));
      assert.ok(html.includes(`href="../archive/${specimen}.html"`));
      const target=read(`${lang}/archive/${specimen}.html`);
      assert.match(target,/class="archive-not-for-sale"/);
      assert.ok(target.includes(`rel="canonical" href="${domain}/${lang}/archive/${specimen}.html"`));
    }
  });
}
