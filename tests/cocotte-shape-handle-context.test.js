'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pins,render,verifiedRecords,marker}=require('../scripts/pseo/archive-release/cocotte-shape-handle-context.cjs');
const root=path.join(__dirname,'..');
const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const shapes=pins.map(p=>({shape:p.shape,objects:[{slug:p.slug,category:'Cocottes'}]}));

test('actual independently photographed round flat handles and oval loop handles are exact registry owners',()=>{
 const registry=require('../archive/shape-collections.json').shapes;
 for(const p of pins)assert.equal(registry[p.shape].filter(x=>x.slug===p.slug&&x.recordSha256===p.recordSha).length,1);
 assert.ok(verifiedRecords(root,shapes).every(Boolean));
 for(const language of ['en','fr']){
  const html=render(root,shapes,language,esc);
  assert.match(html,new RegExp('id="'+marker+'"'));
  assert.equal((html.match(/<img /g)||[]).length,3);
  assert.match(html,/round-chartreuse-cocotte-flat-ended-handles\/view-4-small.webp/);
  assert.match(html,/orange-oval-cocotte-e-marked-lid-and-ribbed-base\/view-1-small.webp/);
  assert.match(html,/orange-oval-cocotte-e-marked-lid-and-ribbed-base\/view-4.webp/);
  assert.match(html,/orange-oval-cocotte-e-marked-lid-and-ribbed-base\/view-5.webp/);
  assert.doesNotMatch(html,/@type.*Offer|priceCurrency|data-enquiry/);
 }
 assert.equal(render(root,shapes.slice(0,1),'en',esc),'');
});

test('missing or changed exact media removes the optional comparison without affecting other galleries',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cc-shape-handle-'));
 try{
  for(const name of ['archive/public-photo-release.json',...pins.flatMap(p=>['archive/'+p.slug+'/info.json',...p.assets.map(a=>a.path.slice(1))])]){
   const dst=path.join(dir,name);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(path.join(root,name),dst);
  }
  assert.ok(render(dir,shapes,'en',esc));
  fs.writeFileSync(path.join(dir,pins[0].assets[0].path.slice(1)),'wrong');
  assert.equal(render(dir,shapes,'en',esc),'');
  assert.equal(render(dir,shapes,'fr',esc),'');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
