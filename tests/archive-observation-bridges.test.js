'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const bridge=require('../scripts/pseo/archive-release/archive-observation-bridges.cjs');
const {esc}=require('../scripts/pseo/archive-release/view.cjs');
const {knownCanon}=require('../scripts/pseo/archive-release/build.cjs');
const root=path.resolve(__dirname,'..');
const read=q=>{try{return fs.readFileSync(path.join(root,q.slice(1)),'utf8');}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const clean=q=>{const h=read(q);return h&&bridge.strip(h);};
const isOwner=(h,q)=>knownCanon(h).length===1&&knownCanon(h)[0]==='https://cookandcollect.eu'+q&&!/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(h);
const locale=['en','fr'];
const owner=(l,g)=>'/'+l+'/'+g.owner;
const canon=q=>q.endsWith('/archive/index.html')?q.slice(0,-10):q;
const specimen=(l,s)=>'/'+l+'/archive/'+s.slug+'.html';
const id=g=>'cc-observation-bridge-'+g.id;
const apply=(config=bridge.configured,source=clean)=>bridge.apply(root,{read:source,isOwner,esc,config});
const current=(out,q,source=clean)=>out.get(q)??source(q);
const block=(h,g,kind)=>h.match(new RegExp('<!--cc-observation-bridge:'+g.id+':'+kind+'-->[\\s\\S]*?<!--/cc-observation-bridge:'+g.id+':'+kind+'-->'))?.[0];
test('nineteen released archive groups are connected to eleven existing exact evidence sections on both language editions',()=>{
 const groups=bridge.configured.groups, rendered=apply();
 assert.equal(groups.length,11);assert.equal(groups.reduce((a,g)=>a+g.members.length,0),19);assert.equal(rendered.size,48);
 for(const [q,html] of rendered){assert.equal(html,read(q));assert.equal(bridge.strip(html),clean(q));}
 for(const g of groups)for(const l of locale){
  const q=owner(l,g),h=rendered.get(q),a=block(h,g,'anchor'),b=block(h,g,'owner');
  assert.ok(a&&b&&b.includes('<details class="archive-section cc-compare"')&&!b.match(/<details[^>]*\sopen(?:[=>\s])/) && h.indexOf('id="'+g.anchor+'"')<h.indexOf(a));
  assert.equal(h.split('id="'+id(g)+'"').length,2);
  assert.match(a,new RegExp('href="#'+id(g)+'"'));
  assert.doesNotMatch(b,/<script\b|<form\b|"@type":\s*"Offer"/);
  assert.equal((b.match(/<article>/g)||[]).length,g.members.length);
  for(const s of g.members){
   const p=specimen(l,s),source=rendered.get(p),r=JSON.parse(fs.readFileSync(path.join(root,'archive',s.slug,'info.json')));
   const back=block(source,g,'back');
   assert.ok(back&&back.includes('href="'+canon(q)+'#'+id(g)+'"'));
   assert.ok(source.indexOf('archive-not-for-sale')<source.indexOf(back));
   assert.ok(b.includes('href="'+p+'"'));
   for(const o of s.observations){
    assert.ok(b.includes(esc(r.archive_findings[o.finding][l])));
    for(const v of o.views){
     const photo=r.photos[v.number-1];assert.ok(b.includes('src="/'+photo.small.key+'"')&&b.includes('href="/'+photo.key+'"'));
    }
   }
  }
 }
 assert.equal(bridge.apply(root,{read,isOwner,esc}).size,0,'repeated projection must not move or duplicate any content');
});
test('a stale record or either photo digest withholds both directions without blocking unrelated members',()=>{
 const config=structuredClone(bridge.configured),g=config.groups.find(g=>g.id==='lid-construction'),member=g.members[0],x=g.members[1];
 for(const tamper of [s=>s.recordSha256='0'.repeat(64),s=>s.observations[0].views[0].smallSha256='0'.repeat(64),s=>s.observations[0].views[0].fullSha256='0'.repeat(64)]){
  const c=structuredClone(config);tamper(c.groups.find(r=>r.id===g.id).members[0]);
  const out=apply(c,read);
  for(const l of locale){
   const h=current(out,owner(l,g),read);
   assert.ok(block(h,g,'owner').includes('href="'+specimen(l,x)+'"'));
   assert.ok(!block(h,g,'owner').includes('href="'+specimen(l,member)+'"'));
   assert.ok(!block(current(out,specimen(l,member),read),g,'back'));
  }
 }
});
test('missing FR owner anchor, duplicate ID, noncanonical or nonreciprocal language suppress the two-way group',()=>{
 const g=bridge.configured.groups.find(g=>g.id==='literal-base-numbers');
 for(const bad of [
  h=>h.replace('id="'+g.anchor+'"','id="not-the-owner"'),
  h=>h+'<i id="'+g.anchor+'"></i>',
  h=>h.replace('rel="canonical"','rel="alternate"'),
  h=>h.replace('hreflang="en"','hreflang="xx"')]){
  const source=q=>q===owner('fr',g)?bad(read(q)):read(q);
  const out=apply(bridge.configured,source);
  for(const l of locale){
   assert.ok(!block(current(out,owner(l,g),source),g,'owner'));
   for(const s of g.members)assert.ok(!block(current(out,specimen(l,s),source),g,'back'));
  }
 }
});
test('missing non-sale marker suppresses the specimen in both locales; malformed or duplicate config fails closed',()=>{
 const config=structuredClone(bridge.configured),g=config.groups[0],s=g.members[0],source=q=>q===specimen('fr',s)?read(q).replace('class="archive-not-for-sale"','class="other"'):read(q);
 const out=apply(config,source);
 for(const l of locale){
  assert.ok(!block(current(out,owner(l,g),source),g,'owner'));
  assert.ok(!block(current(out,specimen(l,s),source),g,'back'));
 }
 for(const change of [
  c=>c.groups.push(c.groups[0]),
  c=>c.groups[0].owner='https://unrelated.example/',
  c=>c.groups[1].members.push(c.groups[0].members[0]),
  c=>c.groups[0].members[0].observations[0].views[0].number=0]){
  const c=structuredClone(config);change(c);assert.throws(()=>apply(c));
 }
});
