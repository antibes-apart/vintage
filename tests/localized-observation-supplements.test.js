'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const engine=require('../scripts/pseo/archive-release/localized-observation-supplements.cjs');
const {esc}=require('../scripts/pseo/archive-release/view.cjs');
const {knownCanon}=require('../scripts/pseo/archive-release/build.cjs');
const root=path.resolve(__dirname,'..'),g=engine.configured.groups[0],id='cc-localized-observation-'+g.id;
const read=q=>{try{return fs.readFileSync(path.join(root,q.slice(1)),'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const clean=q=>{const h=read(q);return h&&engine.strip(h);};
const isOwner=(html,q)=>knownCanon(html).length===1&&knownCanon(html)[0]==='https://cookandcollect.eu'+q&&!/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html);
const owner=(l,e)=>'/'+l+'/archive/'+e.source.slug+'.html';
const originalConfig={...engine.configured,groups:[g]};
const run=(config=originalConfig,source=clean)=>engine.apply(root,{read:source,isOwner,esc,config});
const current=(out,q,source)=>out.get(q)??source(q);
const block=(h,kind)=>h.match(new RegExp('<!--cc-localized-observation:'+g.id+':'+kind+'-->[\\s\\S]*?<!--/cc-localized-observation:'+g.id+':'+kind+'-->'))?.[0];
test('existing standalone Dutch marking guide gains a native collapsed photo comparison and four reciprocal archive links',()=>{
 const out=run();assert.equal(out.size,5);
 for(const [q,html] of out){assert.equal(html,read(q));assert.equal(engine.strip(html),clean(q));}
 const html=out.get(g.owner),panel=block(html,'guide'),anchor=block(html,'anchor');
 assert.match(html,/<html lang="nl">/);assert.ok(isOwner(html,g.owner));
 assert.doesNotMatch(html,/<link[^>]*rel="alternate"|hreflang|noindex/);
 assert.ok(anchor.includes('href="#'+id+'"')&&html.indexOf(anchor)<html.indexOf(panel));
 assert.match(panel,/<details class="guide-section"/);assert.doesNotMatch(panel,/<details[^>]*\sopen(?:[=>\s])/);
 assert.match(panel,/geen gemeten diameter/);assert.match(panel,/bewijzen geen gelijk model/);
 assert.match(panel,/niet te koop/);assert.doesNotMatch(panel,/<form\b|<script\b|"@type":\s*"Offer"/);
 assert.equal((panel.match(/<img /g)||[]).length,4);
 for(const e of g.examples){
  assert.ok(panel.includes('href="'+owner('en',e)+'"'));
  for(const l of ['en','fr']){
   const p=owner(l,e),h=out.get(p),back=block(h,'back');
   assert.ok(back&&back.includes('href="'+g.owner+'#'+id+'"'));
   assert.ok(h.indexOf('archive-not-for-sale')<h.indexOf(back));assert.ok(isOwner(h,p));
  }
  for(const o of e.source.observations)for(const v of o.views){
   const f='/img/archive-specimens/'+e.source.slug+'/view-'+v.number;
   assert.ok(panel.includes('href="'+f+'.webp"')&&panel.includes('src="'+f+'-small.webp"'));
  }
 }
 assert.equal(run(originalConfig,read).size,0);
 assert.equal(read('/sitemap.xml').split('<loc>https://cookandcollect.eu'+g.owner+'</loc>').length,2);
});
test('wrong record or full/thumbnail pin withdraws the whole two-specimen comparison and all backlinks',()=>{
 for(const bad of [s=>s.recordSha256='0'.repeat(64),s=>s.observations[0].views[0].fullSha256='0'.repeat(64),s=>s.observations[0].views[0].smallSha256='0'.repeat(64)]){
  const c=structuredClone(originalConfig);bad(c.groups[0].examples[1].source);
  const out=run(c,read);
  assert.ok(!block(current(out,g.owner,read),'guide')&&!block(current(out,g.owner,read),'anchor'));
  for(const e of g.examples)for(const l of ['en','fr'])assert.ok(!block(current(out,owner(l,e),read),'back'));
 }
});
test('missing guide mount or a noncanonical, nonreciprocal or non-sale source fails closed for both examples and both languages',()=>{
 for(const [route,bad] of [
  [g.owner,h=>h.replace('id="archive-examples"','id="missing"')],
  [g.owner,h=>h.replace('name="cc-localized-guide"','name="other"')],
  [owner('fr',g.examples[0]),h=>h.replace('rel="canonical"','rel="alternate"')],
  [owner('en',g.examples[1]),h=>h.replace('hreflang="fr"','hreflang="xx"')],
  [owner('fr',g.examples[1]),h=>h.replace('class="archive-not-for-sale"','class="other"')]]){
  const source=q=>q===route?bad(read(q)):read(q),out=run(originalConfig,source);
  assert.ok(!block(current(out,g.owner,source),'guide'));
  for(const e of g.examples)for(const l of ['en','fr'])assert.ok(!block(current(out,owner(l,e),source),'back'));
 }
});
test('duplicate, malformed or falsely equivalent localized owner configuration is rejected',()=>{
 for(const bad of [c=>c.groups.push(c.groups[0]),c=>c.groups[0].owner='/nl/guides/vervangend-deksel-gietijzeren-braadpan-opmeten.html',c=>c.groups[0].examples[0].alt.pop(),c=>c.groups[0].examples[1].source.slug=c.groups[0].examples[0].source.slug]){
  const c=structuredClone(originalConfig);bad(c);assert.throws(()=>run(c));
 }
});

const fr=engine.configured.groups.find(x=>x.id==='fr-nomar-inscriptions-20-29');
const fid='cc-localized-observation-'+fr.id;
const frConfig={...engine.configured,groups:[fr]};
const frBlock=(h,kind)=>h.match(new RegExp('<!--cc-localized-observation:'+fr.id+':'+kind+'-->[\\s\\S]*?<!--/cc-localized-observation:'+fr.id+':'+kind+'-->'))?.[0];
test('approved standalone French guide shows the two distinct Nomar inscriptions at their actual component locations',()=>{
 const out=run(frConfig),html=out.get(fr.owner),panel=frBlock(html,'guide');
 assert.equal(out.size,5);
 assert.equal(html,read(fr.owner));
 assert.ok(isOwner(html,fr.owner));
 assert.match(html,/<html lang="fr">/);
 assert.match(html,/name="cc-archive-guide" content="nomar-identification-cocotte-ou-fondue-fr"/);
 assert.doesNotMatch(html,/<link[^>]*rel="alternate"|noindex/);
 assert.match(panel,/NOMAR et PAUL BOCUSE/);
 assert.match(panel,/20 \/ nomar \/ FRANCE/);
 assert.match(panel,/L’AUTOMIJOTEUR/);
 assert.match(panel,/hors vente/);
 assert.match(panel,/ne sont pas ici des diamètres mesurés/);
 assert.equal((panel.match(/<img /g)||[]).length,4);
 for(const e of fr.examples){
  assert.ok(panel.includes('href="'+owner('fr',e)+'"'));
  for(const l of ['en','fr']){
   const p=owner(l,e),h=out.get(p);
   assert.equal(h,read(p));
   assert.ok(frBlock(h,'back').includes('href="'+fr.owner+'#'+fid+'"'));
   assert.ok(isOwner(h,p));
  }
  for(const o of e.source.observations)for(const v of o.views){
   const f='/img/archive-specimens/'+e.source.slug+'/view-'+v.number;
   assert.ok(panel.includes('href="'+f+'.webp"')&&panel.includes('src="'+f+'-small.webp"'));
  }
 }
 assert.equal(run(engine.configured,read).size,0);
 assert.equal(read('/sitemap.xml').split('<loc>https://cookandcollect.eu'+fr.owner+'</loc>').length,2);
});
test('revoked French guide identity or changed evidence removes the comparison and its four back-links, preserving the existing Dutch one',()=>{
 const c=structuredClone(engine.configured);c.groups[1].examples[1].source.observations[0].views[0].smallSha256='0'.repeat(64);
 for(const [conf,src] of [[c,read],[engine.configured,q=>q===fr.owner?read(q).replace('name="cc-archive-guide"','name="other"'):read(q)]]){
  const out=run(conf,src);
  assert.ok(!frBlock(current(out,fr.owner,src),'guide'));
  for(const e of fr.examples)for(const l of ['en','fr'])assert.ok(!frBlock(current(out,owner(l,e),src),'back'));
  assert.ok(block(current(out,g.owner,src),'guide'));
 }
});
