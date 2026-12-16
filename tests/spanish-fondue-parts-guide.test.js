'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const engine=require('../scripts/pseo/localized-evidence-guides.cjs');
const source=require('../scripts/pseo/localized-guide-photo-evidence.json');
const root=path.resolve(__dirname,'..'), site='https://cookandcollect.eu';
const g=engine.registered().find(x=>x.workflow==='fondue-parts');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('assembled, inverted and empty-support views must show the same archived set; neither source mode accepts stale photos',()=>{
 const cases=engine.evidence(root,g);
 assert.deepEqual(cases.map(x=>x.views.map(v=>v.side)),[
  ['assembled','pot-underside','empty-support'],['side-assembled'],['upper-assembled']
 ]);
 assert.equal(new Set(cases.flatMap(x=>x.views.map(v=>v.src))).size,5);
 assert.equal(new Set(cases[0].views.map(x=>x.specimen)).size,1);
 for(const change of [
  p=>p['ES-assembled'].role='empty-support',
  p=>p['ES-pot-underside']={...p['ES-side-assembled'],role:'pot-underside'},
  p=>p['ES-empty-support'].recordSha256='0'.repeat(64),
  p=>p['ES-assembled'].photoSha256='0'.repeat(64),
  p=>p['ES-upper-assembled'].photoSha256='0'.repeat(64),
  p=>p['ES-side-assembled'].assetPath='../private.webp',
  p=>p['ES-upper-assembled'].index=2
 ]){
  const edited=structuredClone(source);change(edited);
  assert.throws(()=>engine.evidence(root,g,edited),/localized|Localized/);
 }
 assert.throws(()=>engine.evidence(root,{...g,cases:g.cases.slice(1)}),/requires separated, side and upper/);
});
test('Spanish guide is a sole ordinary canonical and archive-photo checklist, not a commerce offer',()=>{
 const html=read(g.route);
 assert.match(html,/<html lang="es">/);
 assert.ok(html.includes('rel="canonical" href="'+site+g.route+'"'));
 assert.doesNotMatch(html,/rel="alternate"|hreflang|noindex|\{\{\w+\}\}|data-item-id=|€|\/collection\/[^"<]+\.html/);
 assert.match(html,/No des por hecho que falta/);
 assert.match(html,/Recipiente boca abajo con el soporte al fondo/);
 assert.match(html,/no identifica las piezas vintage/);
 assert.equal([...html.matchAll(/data-component-view=/g)].length,5);
 assert.equal(read('sitemap.xml').split(`<loc>${site+g.route}</loc>`).length,2);
 assert.doesNotMatch(read('sitemap-archive.xml'),/fondue-vintage-soporte-quemador/);
 for(const [lang,label] of [['fr','en espagnol'],['en','in Spanish']]){
  const idx=read(`${lang}/guides/index.html`);
  const marker=[...idx.matchAll(/<p class="guide-index-intro" data-localized-guide-link>[\s\S]+?<\/p>/g)].map(([m])=>m).find(m=>m.includes(g.route));
  assert.ok(marker.includes(`<a href="${g.route}" lang="es">`));
  assert.match(marker,new RegExp(label));
  assert.doesNotMatch(marker,/hreflang|rel="alternate"/);
 }
 for(const {specimen} of engine.evidence(root,g)) {
  const ref=`/en/archive/${specimen}.html`;
  assert.ok(html.includes(`href="${ref}"`));
  assert.match(read(ref),/archive-not-for-sale/);
 }
});
