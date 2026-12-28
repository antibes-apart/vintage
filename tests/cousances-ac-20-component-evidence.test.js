'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const m=require('../manifest.json');
const mod=require('../scripts/pseo/archive-release/cousances-ac-20-component-evidence.cjs');
const {esc}=require('../scripts/pseo/archive-release/view.cjs');
const root=path.resolve(__dirname,'..');
const read=(lang,r)=>fs.readFileSync(path.join(root,lang,r),'utf8');

test('only exact sold public source record and three existing photo pins qualify the A/C and 20 comparison',()=>{
 assert.equal(mod.eligible(root,m),true);
 const row=m.items.find(x=>x.id===mod.specimen);
 for(const bad of [{sold:false},{curated:true},{category:'Terrines'},{images:row.images.filter(x=>!x.endsWith('/8.jpg'))}]){
  const copy={...m,items:m.items.map(x=>x!==row?x:{...row,...bad})};assert.equal(mod.eligible(root,copy),false);
 }
 assert.equal(mod.eligible(root,{...m,selection:[{id:mod.specimen}]}),false);
 assert.equal(mod.eligible(root,{...m,items:[...m.items,row]}),false);
 for(const name of ['info.json',...Object.values(mod.photos).map(x=>x[0])]){
  assert.equal(mod.eligible(root,m,f=>f.endsWith('/'+name)?Buffer.from('changed'):fs.readFileSync(f)),false);
 }
});

test('both existing sold listing pages and both maker guides preserve exact photo, canonical and non-sale semantics',()=>{
 for(const lang of ['en','fr']){
  const g=read(lang,mod.guide),p=read(lang,mod.item);
  assert.equal(g.split('id="'+mod.anchor+'"').length,2);
  assert.equal(p.split('id="'+mod.anchor+'-product"').length,2);
  const a=g.split('<!--cousances-ac-20-components:guide-->')[1].split('<!--/cousances-ac-20-components:guide-->')[0];
  const b=p.split('<!--cousances-ac-20-components:item-->')[1].split('<!--/cousances-ac-20-components:item-->')[0];
  assert.match(a,/<details class="guide-section"/);assert.doesNotMatch(a,/<details[^>]*\sopen\b/);
  assert.equal((a.match(/<img /g)||[]).length,2);
  for(const [f] of Object.values(mod.photos)){
   const href='href="../../items/'+mod.specimen+'/'+f+'"';
   assert.ok(a.includes(href)&&b.includes(href));
  }
  assert.ok(a.includes('href="../'+mod.item+'"'));
  assert.ok(b.includes('href="../'+mod.guide+'#'+mod.anchor+'"'));
  assert.match(a,/20[^<]*A\/C/);assert.match(a,/20 cm/);assert.match(b,/20 cm/);
  assert.match(a,lang==='fr'?/ne date pas cet exemplaire/:/does not date this example/);
  assert.match(p,/data-item-status="sold"/);assert.match(p,/data-purchasable="false"/);assert.match(p,/"availability":"https:\/\/schema.org\/SoldOut"/);
  assert.doesNotMatch(p,/data-enquiry="(?:purchase|offer)"/);
  for(const [h,r] of [[g,mod.guide],[p,mod.item]])assert.ok(h.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/'+r+'"'));
 }
});

test('projector is idempotent and removes all four optional blocks when evidence or one owner is withdrawn',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cc-ac20-components-'));
 try{
  const files=['info.json',...Object.values(mod.photos).map(x=>x[0])].map(f=>'items/'+mod.specimen+'/'+f);
  for(const lang of ['en','fr'])for(const r of [mod.guide,mod.item])files.push(lang+'/'+r);
  for(const f of files){fs.mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});fs.copyFileSync(path.join(root,f),path.join(dir,f));}
  assert.equal(mod.update(dir,m,esc),true);
  for(const lang of ['en','fr'])for(const r of [mod.guide,mod.item])assert.equal(fs.readFileSync(path.join(dir,lang,r),'utf8'),read(lang,r));
  fs.writeFileSync(path.join(dir,'items',mod.specimen,'8.jpg'),'stale');
  assert.equal(mod.update(dir,m,esc),false);
  for(const lang of ['en','fr'])for(const r of [mod.guide,mod.item])assert.equal(fs.readFileSync(path.join(dir,lang,r),'utf8'),mod.strip(read(lang,r)));
  fs.copyFileSync(path.join(root,'items',mod.specimen,'8.jpg'),path.join(dir,'items',mod.specimen,'8.jpg'));
  const missing=path.join(dir,'fr',mod.guide);
  fs.writeFileSync(missing,fs.readFileSync(missing,'utf8').replace('<!--/number-locations-->','<!--missing-->'));
  assert.equal(mod.update(dir,m,esc),false);
  for(const lang of ['en','fr'])assert.ok(!fs.readFileSync(path.join(dir,lang,mod.item),'utf8').includes('cousances-ac-20-components:item'));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
