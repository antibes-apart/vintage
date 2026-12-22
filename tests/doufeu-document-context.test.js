'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto');
const cfg=require('../archive/comparisons.json');
const c=require('../scripts/pseo/archive-release/doufeu-document-context.cjs');
const locales=['en','fr'],owner='archive-cocottes';
const source=cfg.groups.find(g=>g.id===c.comparisonId);
const evidence=()=>new Map([[owner,structuredClone(source)]]);
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
test('the fourth lid comparison card has three exact photos, without claiming a standalone owner',()=>{
 assert.equal(source.cards.length,4);
 assert.equal(source.cards.flatMap(card=>card.views).length,6);
 const newCard=source.cards.at(-1);
 assert.equal(newCard.specimen,undefined);
 assert.deepEqual(newCard.views,c.pins);
 for(const p of newCard.views){
  const bytes=fs.readFileSync(path.join(process.cwd(),p.path.slice(1)));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256);
  assert.ok(bytes.length<125000);
 }
 for(const l of locales){
  assert.equal(source.copy[l].cards.at(-1).captions.length,3);
  assert.match(source.copy[l].cards.at(-1).body,/INT\. PATENT/);
  assert.match(source.copy[l].cards.at(-1).body,/22/);
  assert.doesNotMatch(source.copy[l].cards.at(-1).body,/198[02]/);
 }
 assert.equal(c.admitted(evidence()),true);
 const wrong=evidence();wrong.get(owner).cards.at(-1).views[0].sha256='0'.repeat(64);
 assert.equal(c.admitted(wrong),false);
 const unknown=evidence();unknown.get(owner).cards.at(-1).specimen='not-an-owner';
 assert.equal(c.admitted(unknown),false);
});
test('both canonical guides and archive comparisons gain one reciprocal source context and withdraw together',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'cc-doufeu-context-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const write=(l,route,html)=>{const f=path.join(root,l,route);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,html);};
 const read=(l,route)=>fs.readFileSync(path.join(root,l,route),'utf8');
 const shell=(l,route,body)=>'<html lang="'+l+'"><head><link rel="canonical" href="https://cookandcollect.eu/'+l+'/'+route+'"></head>'+body+'</html>';
 for(const l of locales){
  write(l,c.guide,shell(l,c.guide,'<section class="guide-section" id="dating-step-5" aria-labelledby="dating-step-5-heading"><p class="guide-note">Keep note</p></section><section aria-labelledby="guide-refs"><h2 id="guide-refs">Sources</h2><dl><dt id="dating-period-citations">Dated sources</dt><dd>Original entry</dd></dl></section>'));
  write(l,c.archive,shell(l,c.archive,'<div role="region" class="cc-compare" id="'+c.comparisonId+'">'+c.pins.map(p=>'<img src="'+p.path+'">').join('')+'</div><!--/cc-archive-comparison-->'));
 }
 c.update(root,evidence(),escape);
 const once=locales.flatMap(l=>[read(l,c.guide),read(l,c.archive)]);
 for(const l of locales){
  const guide=read(l,c.guide),archive=read(l,c.archive);
  assert.match(guide,/#cc-cocotte-lid-compare/);
  assert.match(guide,/id="dating-doufeu-patent"/);
  assert.ok(guide.includes(c.pdf));
  assert.ok(guide.indexOf('id="dating-period-citations"')<guide.indexOf('id="'+c.refId+'"'));
  assert.ok(archive.includes('../'+c.guide+'#'+c.refId));
 }
 c.update(root,evidence(),escape);
 assert.deepEqual(locales.flatMap(l=>[read(l,c.guide),read(l,c.archive)]),once);
 write('fr',c.archive,read('fr',c.archive).replace(c.pins[0].path,'missing.webp'));
 c.update(root,evidence(),escape);
 for(const l of locales)for(const route of [c.guide,c.archive])assert.doesNotMatch(read(l,route),/cc-doufeu-document-context|dating-doufeu-patent/);
});
test('actual bilingual build links a dated source to the comparison without dating the specimen',()=>{
 for(const lang of locales){
  const guide=fs.readFileSync(lang+'/'+c.guide,'utf8'),archive=fs.readFileSync(lang+'/'+c.archive,'utf8');
  const step=guide.split('id="dating-step-5"')[1].split('</section>')[0];
  const refs=guide.split('id="guide-refs"')[1].split('</section>')[0];
  const region=archive.split('id="'+c.comparisonId+'"')[1].split('<!--/cc-archive-comparison-->')[0];
  assert.ok(step.includes('../'+c.archive+'#'+c.comparisonId));
  assert.ok(step.includes('#'+c.refId));
  assert.ok(refs.includes('id="'+c.refId+'"')&&refs.includes(c.pdf));
  assert.ok(refs.includes('1980')&&refs.includes('1982')&&refs.includes('INT. PATENT'));
  assert.ok(region.includes('../'+c.guide+'#'+c.refId));
  assert.doesNotMatch(region,/198[02]/);
  assert.equal((region.match(/<article>/g)||[]).length,4);
  assert.equal((region.match(/<img /g)||[]).length,6);
  for(const p of c.pins)assert.ok(region.includes('src="'+p.path+'"'));
 }
});
