'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const config=require('../scripts/pseo/archive-release/champagne-handle-views.json');
const {select,render,apply}=require('../scripts/pseo/archive-release/localized-paired-photo-panels.cjs');
const root=path.resolve(__dirname,'..'), site='https://cookandcollect.eu';
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const caseLinks=config.cases.map(c=>'/en/archive/'+c.specimen+'.html');
const approved=q=>caseLinks.includes(q);
const active=Object.entries(config.owners).map(([locale,c])=>({locale,...c}));

test('paired photos use exact first-party archived outside/inside observations; mismatches fail closed',()=>{
 const rows=select(root,approved);
 assert.equal(rows.length,2);
 assert.deepEqual(rows.flatMap(r=>r.photos.map(p=>p.feature)),['exterior','interior','exterior','interior']);
 assert.equal(new Set(rows.flatMap(r=>r.photos.map(p=>p.image))).size,4);
 assert.deepEqual(rows.map(r=>r.href),caseLinks);
 assert.deepEqual(select(root,q=>q!==caseLinks[1]),[]);
 for(const mutation of [
   d=>d.cases[0].views.reverse(),
   d=>d.cases[1].views[1].asset=d.cases[0].views[1].asset,
   d=>d.cases[0].recordSha256='0'.repeat(64),
   d=>d.cases[1].views[1].asset.sha256='0'.repeat(64),
   d=>d.cases[1].views[1].asset=d.cases[1].views[0].asset,
   d=>d.cases[1]=d.cases[0],
   d=>d.category='other'
 ]){
  const settings=structuredClone(config);mutation(settings);
  assert.deepEqual(select(root,approved,settings),[]);
 }
 assert.equal(render(rows,'fr'),'');
});
test('existing owner boundaries preserve both current alternatives and suppress half rollouts',()=>{
 const fake=({locale,route,intentId})=>`<html lang="${locale}"><link rel="canonical" href="${site+route}"><meta name="cc-archive-guide" content="${intentId}"><section class="guide-references"></section>`;
 const [a,b]=active;
 const from=q=>fake(active.find(r=>r.route===q));
 assert.equal(apply(root,{active,read:from,verified:approved}).size,2);
 assert.equal(apply(root,{active:[a],read:from,verified:approved}).size,0);
 assert.equal(apply(root,{active,read:q=>q===b.route?null:from(q),verified:approved}).size,0);
 assert.equal(apply(root,{active,read:q=>q===b.route?from(q).replace('guide-references','unrelated'):from(q),verified:approved}).size,0);
});
for(const {locale,route} of active) {
 test(locale+' guide adds one same-vessel inspection section without changing language or canonical',()=>{
  const html=read(route);
  const marker=`<section class="guide-section" id="${config.id}"`;
  assert.equal(html.split(marker).length,2);
  assert.ok(html.includes(`<html lang="${locale}">`));
  assert.ok(html.includes(`rel="canonical" href="${site+route}"`));
  for (const other of active) assert.ok(html.includes(`rel="alternate" hreflang="${other.locale}" href="${site+other.route}"`));
  const panel=marker+html.split(marker)[1].split('<!-- /paired-photo-panel -->')[0];
  assert.deepEqual([...panel.matchAll(/data-paired-view="([^"]+)"/g)].map(([,v])=>v),['exterior','interior','exterior','interior']);
  assert.doesNotMatch(panel,/data-item-id=|data-cc-stock=|\/collection\/|€|\b[0-9]+\s*kg/);
  for (const q of caseLinks) {
   assert.ok(panel.includes(`href="${q}"`));
   assert.match(read(q),/archive-not-for-sale/);
  }
  assert.equal(read('sitemap.xml').split(`<loc>${site+route}</loc>`).length,2);
 });
}
