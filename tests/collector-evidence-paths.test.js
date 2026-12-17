'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {apply}=require('../scripts/pseo/archive-release/collector-evidence-paths.cjs');
const read=q=>{try{return fs.readFileSync(path.join(__dirname,'..',q.endsWith('/')?q+'index.html':q),'utf8');}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const block=h=>h.match(/<section class="archive-section" id="cc-collector-evidence-paths"[\s\S]*?<\/section>\n/)?.[0];
const clean=q=>{const h=read(q);return h&&block(h)?h.replace(block(h),''):h;};
const isOwner=(h,q)=>h.includes('rel="canonical" href="https://cookandcollect.eu'+q+'"')&&!/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(h);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const anchorLinks=h=>[...block(h).matchAll(/href="([^"#]+)#([^"]+)"/g)];
test('FR and EN archive hubs gain only a semantic, no-JS map to nine exact existing evidence sections',()=>{
 const rendered=apply({read:clean,isOwner,esc});
 assert.equal(rendered.size,2);
 for(const l of ['fr','en']){
  const route='/'+l+'/archive/index.html';
  const html=rendered.get(route), sec=block(html);
  assert.equal(html,read(route)); assert.equal(html.replace(sec,''),clean(route));
  assert.match(sec,l==='fr'?/Je lis une inscription/:/I can read a mark/);
  assert.doesNotMatch(sec,/<(?:script|img|form)\b/i);
  assert.equal((sec.match(/<h3>/g)||[]).length,3);
  const links=anchorLinks(html);
  assert.equal(links.length,9); assert.equal(new Set(links.map(m=>m[0])).size,9);
  for(const [,owner,id] of links){
   assert.ok(owner.startsWith('/'+l+'/archive/'));
   const target=read(owner);
   assert.ok(isOwner(target,owner));
   assert.equal(target.split('id="'+id+'"').length,2);
  }
 }
 assert.equal(apply({read,isOwner,esc}).size,0);
});
test('spoofed canonical, missing target and duplicate IDs suppress the paired evidence in both languages',()=>{
 const broken=q=>{
  let h=clean(q);
  if(q==='/fr/archive/index.html')h=h.replace('id="cc-archive-mark-register"','id="missing-mark"');
  if(q==='/en/archive/reference-archive-cocottes.html')h=h.replace('rel="canonical"','rel="alternate"');
  if(q==='/en/archive/reference-archive-baking-serving-dishes.html')h=h.replace('id="cc-baking-listed-reference-views"','id="cc-baking-listed-reference-views"')+'<i id="cc-baking-listed-reference-views"></i>';
  return h;
 };
 const out=apply({read:broken,isOwner,esc});
 assert.equal(out.size,2);
 for(const [,html] of out){
  assert.equal(anchorLinks(html).length,4);
  assert.doesNotMatch(block(html),/#cc-(?:archive-mark-register|cocotte-size-mark|baking-mark-32|cocotte-recorded-measurements|baking-listed-reference-views)"/);
 }
 assert.equal(apply({read:q=>q==='/fr/archive/index.html'?null:clean(q),isOwner,esc}).size,0);
});
