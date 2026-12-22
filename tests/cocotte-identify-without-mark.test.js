'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const m=require('../scripts/pseo/archive-release/cocotte-identify-without-mark.cjs');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
test('existing FR and EN identification guide addresses an unreadable mark and links the separate seller-photo checklist',()=>{
 for(const l of ['en','fr']){
  const page=fs.readFileSync(l+'/'+m.guide,'utf8'),section=page.split('id="'+m.anchor+'"')[1]?.split('</section>')[0];
  assert.ok(section);
  assert.match(section,l==='en'?/One overall photograph can be enough/:/Une vue générale peut suffire/);
  assert.match(section,l==='en'?/single additional detail.*may help/:/un seul détail supplémentaire.*peut aider/);
  assert.match(section,l==='en'?/leave the maker or date unresolved/:/laissez l’attribution ou la date incertaine/);
  assert.equal((section.match(/<a /g)||[]).length,1);assert.ok(section.includes('href="vintage-cocotte-photo-checklist.html"'));
  const check=fs.readFileSync(l+'/'+m.checklist,'utf8');
  assert.equal(check.split('href="european-enamelled-cast-iron-makers.html#'+m.anchor+'"').length,2);
  assert.doesNotMatch(section,/data-enquiry|in_stock|<img |<form/);
 }
});
test('neutral checklist cross-links are idempotent and disappear if one canonical owner is unavailable',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'cc-identify-without-mark-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const files=['en','fr'].flatMap(l=>[m.guide,m.checklist].map(p=>l+'/'+p));
 for(const f of files){const dest=path.join(root,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(f,dest);}
 assert.equal(m.update(root,esc),true);
 const readAll=()=>files.map(f=>fs.readFileSync(path.join(root,f),'utf8'));
 const once=readAll();assert.equal(m.update(root,esc),true);assert.deepEqual(readAll(),once);
 fs.writeFileSync(path.join(root,'fr',m.checklist),'<html>Unavailable canonical</html>');
 assert.equal(m.update(root,esc),false);
 for(const body of readAll())assert.doesNotMatch(body,/cc-cocotte-without-clear-mark|<!--without-clear-mark-->/);
});