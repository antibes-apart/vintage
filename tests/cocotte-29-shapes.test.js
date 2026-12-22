'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto');
const m=require('../scripts/pseo/archive-release/cocotte-29-shapes.cjs');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const get=()=>JSON.parse(fs.readFileSync('manifest.json','utf8'));
const source=(s,p)=>'items/'+s.id+'/'+p.file;
const guide=m.guide;
test('exact source evidence supports two different photographed 29 forms with no new stock or dating claim',()=>{
 const manifest=get();assert.equal(m.evidence(process.cwd(),manifest),true);
 assert.equal(m.evidence(process.cwd(),manifest,()=>Buffer.from('drift')),false);
 assert.equal(m.evidence(process.cwd(),{...manifest,selection:[{id:m.samples[0].id}]}),false);
 for(const l of ['en','fr']){
  const page=fs.readFileSync(l+'/'+guide,'utf8'),section=page.split('id="'+m.anchor+'"')[1]?.split('</section>')[0];
  assert.ok(section);assert.equal((section.match(/<img /g)||[]).length,4);
  assert.match(section,/LE CREUSET · 29 · MADE IN FRANCE/);
  assert.match(section,l==='en'?/does not make these the same exact model/:/ne suffit pas à identifier un même modèle exact/);
  assert.doesNotMatch(section,/\d+\s*(?:€|EUR)|data-enquiry|in_stock|"@type"\s*:\s*"Offer"/);
  for(const s of m.samples){
   assert.ok(section.includes('../collection/'+s.id+'.html'));
   const record=manifest.items.find(x=>x.id===s.id);
   for(const p of s.photos){
    assert.equal(createHash('sha256').update(fs.readFileSync(source(s,p))).digest('hex'),p.sha);
    assert.ok(section.includes('src="../../'+source(s,p)+'" width="1200" height="1600"'));
   }
   const item=fs.readFileSync(l+'/collection/'+s.id+'.html','utf8');
   assert.equal(item.split('../'+guide+'#'+m.anchor).length,2);
   if(record.sold)assert.match(item,/class="sold-badge"/);
  }
  assert.equal(fs.readFileSync(l+'/guides/le-creuset-dating-guide.html','utf8').split('../'+guide+'#'+m.anchor).length,2);
 }
});
test('reciprocal photo comparison is idempotent and removes all its own mounts when exact media drifts',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'cc-num29-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const copy=f=>{const out=path.join(root,f);fs.mkdirSync(path.dirname(out),{recursive:true});fs.copyFileSync(f,out);};
 const routes=[guide,'guides/le-creuset-dating-guide.html',...m.samples.map(s=>'collection/'+s.id+'.html')];
 for(const l of ['en','fr'])for(const r of routes)copy(l+'/'+r);
 for(const s of m.samples)for(const p of s.photos)copy(source(s,p));
 const manifest=get();assert.equal(m.update(root,manifest,esc),true);
 const readAll=()=>['en','fr'].flatMap(l=>routes.map(r=>fs.readFileSync(path.join(root,l,r),'utf8')));
 const once=readAll();assert.equal(m.update(root,manifest,esc),true);assert.deepEqual(readAll(),once);
 fs.writeFileSync(path.join(root,source(m.samples[0],m.samples[0].photos[0])),'changed');
 assert.equal(m.update(root,manifest,esc),false);
 for(const body of readAll())assert.doesNotMatch(body,/number-29-shapes|cc-cocotte-29-shapes/);
});