'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {apply,rows,owners,marker}=require('../scripts/pseo/archive-release/archive-purchase-decisions.cjs');
const root=path.join(__dirname,'..');
const read=q=>{try{return fs.readFileSync(path.join(root,q),'utf8');}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const isOwner=(h,q)=>h.includes('rel="canonical" href="https://cookandcollect.eu'+q+'"')&&!/name="robots" content="[^"]*noindex/.test(h);
const evidence=h=>h?.match(/<section class="archive-section cc-compare" aria-labelledby="cc-purchase-decision-title">[\s\S]*?<\/section>/)?.[0];
const clean=q=>{const h=read(q);return h?.replace(/<section class="archive-section cc-compare" aria-labelledby="cc-purchase-decision-title">[\s\S]*?<\/section>\n/,'').replace(/<p class="archive-guide-link"><a href="[^"]+#cc-purchase-decision-[^"]+">[^<]*<\/a><\/p>/g,'');};
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
test('ten independent FR/EN purchase decisions retain all pinned photos and reciprocal canonicals',()=>{
 const changes=apply(root,{read:clean,isOwner,esc});
 assert.equal(rows.length,10);
 assert.equal(changes.size,48);
 for(const l of ['fr','en'])for(const row of rows){
  const dir='/'+l+'/archive/',owner=dir+owners[row.owner],id=marker+'-'+row.id;
  const file=owner+(row.owner==='root'?'index.html':'');
  const h=changes.get(file);
  // A later commerce pass may append its own HTML between this block and </main>.
  assert.ok(evidence(h));
  assert.equal(evidence(h),evidence(read(file)));
  assert.equal(h.split('id="'+id+'"').length,2);
  const section=h.split('id="'+id+'"')[1].split('</details>')[0];
  assert.ok(section.includes(esc(row.copy[l].title)));
  assert.ok(section.includes(esc(row.copy[l].body)));
  for(const s of row.specimens){
   assert.ok(section.includes('src="'+s.asset.path+'"'));
   assert.ok(section.includes('href="'+dir+s.slug+'.html"'));
   const record=read(dir+s.slug+'.html');
   assert.ok(isOwner(record,dir+s.slug+'.html'));
   assert.ok(record.includes('href="'+owner+'#'+id+'"'));
  }
 }
 assert.equal(apply(root,{read,isOwner,esc}).size,0);
});
test('wrong exact photo, absent peer, noindex or duplicate input does not affect neighboring decisions',()=>{
 const profiles=structuredClone(rows);profiles[0].specimens[0].asset.sha256='f'.repeat(64);
 const blocker='/en/archive/'+profiles[1].specimens[0].slug+'.html';
 const missing='/fr/archive/'+profiles[2].specimens[1].slug+'.html';
 const out=apply(root,{read:q=>q===blocker?clean(q).replace('</title>','</title><meta name="robots" content="noindex">'):q===missing?null:clean(q),isOwner,esc,profiles});
 for(const l of ['fr','en']){
  const page=out.get('/'+l+'/archive/'+owners.baking);
  for(const r of profiles.slice(0,3))assert.ok(!page.includes('id="'+marker+'-'+r.id+'"'));
  assert.ok(page.includes('id="'+marker+'-'+profiles[3].id+'"'));
 }
 assert.throws(()=>apply(root,{read:clean,isOwner,esc,profiles:[rows[0],rows[0]]}),/Duplicate/);
});
