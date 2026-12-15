'use strict';

const fs = require('node:fs');
const {test} = require('node:test');
const assert = require('node:assert/strict');

const read = f => fs.readFileSync(f,'utf8');
const cousances = 'cousances-oval-black-cast-iron-cocotte-with-bridge-handle-9a2f28';
const nomar = 'nomar-paul-bocuse-oval-automijoteur-cocotte-in-matte-black-157cad';
const attestation = id => JSON.parse(read(`archive/${id}/info.json`));
test('the source ledger distinguishes the body inscription from the number on a lid', () => {
  const c = attestation(cousances);
  const n = attestation(nomar);
  assert.ok(c.markings.some(m=>m.text==='COUSANCES FRANCE'&&m.where.en==='Body'));
  assert.ok(c.photos.some(p=>/base exterior embossed with COUSANCES FRANCE/.test(p.alt.en)));
  assert.deepEqual(n.markings.map(m=>[m.text,m.where.en]),[['31','Lid']]);
  assert.match(n.en.title,/Nomar Paul Bocuse/);
  assert.ok(n.photos.some(p=>/31/.test(p.alt.en)));
});
for(const locale of ['en','fr']) {
  test(`${locale}: built maker guide separates evidence categories and keeps both archive routes`, () => {
    const route = `${locale}/guides/european-enamelled-cast-iron-makers.html`;
    const html = read(route);
    const section = html.match(/<section class="guide-section" id="cc-maker-attribution"[\s\S]+?<\/section>/)[0];
    assert.deepEqual([...section.matchAll(/data-cc-maker-proof="([^"]+)"/g)].map(([,s])=>s),['body-mark','number-only']);
    assert.match(section,/COUSANCES FRANCE/);
    assert.match(section,/31/);
    assert.match(section,locale==='en'?/not a signature verified/:/pas une signature vérifiée/);
    assert.match(section,locale==='en'?/does not tell you which workshop/:/ne suffit pas à déterminer quel atelier/);
    assert.match(section,/href="#maker-staub"/);
    assert.ok(html.includes('href="#cc-maker-attribution"'));
    assert.equal(html.split('id="maker-staub"').length,2);
    assert.doesNotMatch(section,/\{\{|1970|1988|2002|€|in stock|disponible/i);
    assert.ok(html.includes(`rel="canonical" href="https://cookandcollect.eu/${route}"`));
    const other = locale==='en'?'fr':'en';
    assert.ok(html.includes(`hreflang="${other}" href="https://cookandcollect.eu/${other}/guides/european-enamelled-cast-iron-makers.html"`));
    for (const id of [cousances,nomar]) {
      assert.ok(section.includes(`href="../archive/${id}.html"`));
      assert.ok(read(`${locale}/archive/${id}.html`).includes(`rel="canonical" href="https://cookandcollect.eu/${locale}/archive/${id}.html"`));
    }
    assert.equal(read('sitemap.xml').split(`<loc>https://cookandcollect.eu/${route}</loc>`).length,2);
  });
}
