'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const rank=require('../scripts/pseo/archive-release/historical-demand-review.cjs');
const anatomy=require('../scripts/pseo/archive-release/archive-anatomy.cjs');
const settings=require('../scripts/pseo/archive-release/archive-anatomy-profiles.json');
const {objects:pins}=require('../archive/public-photo-release.json');
const root=path.resolve(__dirname,'..');
const fr='/fr/archive/reference-archive-frying-pans.html',en='/en/archive/reference-archive-frying-pans.html';
const have=p=>[fr,en].includes(p);
const asOf='2026-12-19';
const signal={source:'gsc',scope:'landing-page',start:'2026-09-30',end:'2026-11-11',clicks:6,impressions:109,locator:'/item.html?id=vintage-cousances-crpire-en-fonte-made-in-france-g'};
const row={intent:'pan-floor-and-wall',signal,owners:[fr,en],material:'exact-reviewed',decision:'enrich',utility:2};
test('dated landing evidence never supplies query volume, automatic release or evidence for competing canonicals',()=>{
 const mixed=rank.choose([row,{...row,intent:'held-copper',material:'pending',decision:'hold',signal:{...signal,scope:'reviewed-query-theme'}},{...row,intent:'competing-pan-guide',decision:'candidate'}],{asOf,ownerExists:have});
 assert.deepEqual(mixed.map(r=>r.outcome),['existing-owner-review','hold','hold']);
 assert.equal(mixed[0].demand,'landing-page');
 assert.equal(mixed[0].dated.ageDays,38);
 assert.equal(mixed[0].searchVolume,undefined);
 assert.equal(rank.choose([row],{asOf,ownerExists:p=>p===fr})[0].outcome,'hold');
});
test('offline score rejects date anomalies, dropped scopes, duplicate intents and future data',()=>{
 const get=([r])=>rank.choose([r],{asOf,ownerExists:have});
 for(const override of [{scope:'query-volume'},{end:'2026-12-18'},{start:'2026-02-31'},{clicks:110},{locator:'/unscoped'}])
  assert.throws(()=>get([{...row,signal:{...signal,...override}}]),/historical observation/);
 assert.throws(()=>rank.choose([row,row],{asOf,ownerExists:have}),/owner/);
});
test('old snapshot cannot populate 7/14/28 comparisons without explicit matched windows',()=>{
 const prior={start:'2026-12-02',end:'2026-12-08',clicks:1,impressions:8}, recent={start:'2026-12-09',end:'2026-12-15',clicks:3,impressions:12};
 const pair={days:7,scope:'fictional matched scope for unit test',prior,recent};
 assert.deepEqual(rank.windows([],{asOf,scope:pair.scope}),[7,14,28].map(days=>({days,state:'unmeasured'})));
 assert.deepEqual(rank.windows([pair],{asOf,scope:pair.scope})[0],{days:7,state:'observed-not-causal',clicksDelta:2,impressionsDelta:4});
 assert.equal(rank.windows([pair],{asOf,scope:'different country/device'})[0].state,'unmeasured');
 assert.equal(rank.windows([pair,pair],{asOf,scope:pair.scope})[0].state,'unmeasured');
});
test('the pan owner requires distinct exact photos and both FR/EN reciprocal archive pages',()=>{
 const def=settings['archive-frying-pans'];
 const slugs=def.profiles[0].specimens.map(x=>x.specimen);
 const records=slugs.map(s=>require(`../archive/${s}/info.json`));
 const theme={id:'archive-frying-pans',landing:{route:'reference-archive-frying-pans.html'},objects:records};
 const ctx={records,pins,linked:new Set(),sourceDir:path.join(root,'archive'),outRoot:root,themes:[theme]};
 const data={'archive-frying-pans':def};
 assert.equal(anatomy.select(ctx,data).get(theme.id)?.[0].cards.length,2);
 assert.equal(anatomy.select({...ctx,linked:new Set([slugs[0]])},data).size,0);
 assert.equal(anatomy.select({...ctx,themes:[{...theme,landing:{route:'competing-new-route.html'}}]},data).size,0);
 const moved=structuredClone(data); moved[theme.id].profiles[0].specimens[0].asset.sha256='f'.repeat(64);
 assert.equal(anatomy.select(ctx,moved).size,0);
 for(const l of ['en','fr']){
  const owner=fs.readFileSync(path.join(root,l,'archive',theme.landing.route),'utf8');
  assert.match(owner,/id="cc-photo-pan-floor-and-wall"/);
  for(const s of slugs){
   const html=fs.readFileSync(path.join(root,l,'archive',s+'.html'),'utf8');
   assert.match(html,/reference-archive-frying-pans.html#cc-photo-pan-floor-and-wall-/);
   assert.match(html,/class="archive-not-for-sale"/);
  }
 }
});
