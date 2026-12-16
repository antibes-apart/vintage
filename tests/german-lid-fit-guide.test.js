'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const engine=require('../scripts/pseo/localized-evidence-guides.cjs');
const source=require('../scripts/pseo/localized-guide-photo-evidence.json');
const root=path.resolve(__dirname,'..'), site='https://cookandcollect.eu';
const g=engine.registered().find(x=>x.workflow==='lid-fit');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('lid fit registry pairs distinct typed views of the exact same oval and seating specimens',()=>{
  const cases=engine.evidence(root,g);
  assert.deepEqual(cases.map(x=>x.views.map(v=>v.side)),[
    ['round-overhead'],['oval-short-axis-view','oval-long-axis-view'],['inside-rim-view','detached-lid-view','side-profile-view']
  ]);
  assert.equal(new Set(cases.flatMap(x=>x.views.map(v=>v.src))).size,6);
  for(const v of cases) assert.equal(new Set(v.views.map(x=>x.specimen)).size,1);
  for (const change of [
    p=>p['DE-O4'].role='oval-long-axis-view',
    p=>p['DE-C7'].recordSha256='0'.repeat(64),
    p=>p['DE-C3'].photoSha256='0'.repeat(64),
    p=>p['DE-O5']={...p['DE-G4'],role:'oval-long-axis-view'},
    p=>p['DE-C2'].index=1
  ]){
    const pins=structuredClone(source);change(pins);
    assert.throws(()=>engine.evidence(root,g,pins),/localized|Localized/);
  }
  assert.throws(()=>engine.evidence(root,{...g,cases:g.cases.slice(0,2)}),/requires round, oval, and seat/);
  const reorder=structuredClone(g);reorder.cases[1].views.reverse();
  assert.throws(()=>engine.evidence(root,reorder),/Invalid localized evidence pin/);
});

test('one distinct German canonical publishes the photo workflow with no size, fit promise or alternate',()=>{
  const html=read(g.route);
  assert.match(html,/<html lang="de">/);
  assert.ok(html.includes('rel="canonical" href="'+site+g.route+'"'));
  assert.doesNotMatch(html,/rel="alternate"|hreflang|noindex|\{\{\w+\}\}|data-item-id=|\b[0-9]+\s*cm|€|\/collection\/[^"<]+\.html/);
  assert.match(html,/keine verlässlichen Messwerte/);
  assert.match(html,/Ähnliche Maße allein zeigen nicht/);
  assert.equal([...html.matchAll(/data-measurement-view=/g)].length,6);
  assert.equal(read('sitemap.xml').split(`<loc>${site+g.route}</loc>`).length,2);
  assert.doesNotMatch(read('sitemap-archive.xml'),/gusseisenbraeter-ersatzdeckel-richtig-messen/);
  for(const [lang,label] of [['fr','en allemand'],['en','in German']]){
    const idx=read(`${lang}/guides/index.html`);
    const marker=[...idx.matchAll(/<p class="guide-index-intro" data-localized-guide-link>[\s\S]+?<\/p>/g)].map(([m])=>m).find(m=>m.includes(g.route));
    assert.ok(marker.includes(`<a href="${g.route}" lang="de">`));
    assert.match(marker,new RegExp(label));
    assert.doesNotMatch(marker,/hreflang|rel="alternate"/);
  }
  for(const {specimen} of engine.evidence(root,g)) {
    const ref=`/en/archive/${specimen}.html`;
    assert.ok(html.includes(`href="${ref}"`));
    assert.match(read(ref),/archive-not-for-sale/);
  }
});
