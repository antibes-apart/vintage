"use strict";
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadComparisons}=require('../scripts/pseo/archive-release/comparison-blocks.cjs');
const root=path.join(__dirname,'..'),archive=path.join(root,'archive');
const src=JSON.parse(fs.readFileSync(path.join(archive,'specimen-comparisons.json')));
const group=src.groups[0], registry=JSON.parse(fs.readFileSync(path.join(archive,'relationship-graph.json'))).owners;
for(const l of ['en','fr'])test('derived fondue gallery uses three published specimens in '+l+' without route inflation',()=>{
 const text=fs.readFileSync(path.join(root,l,'archive','index.html'),'utf8');
 const block=text.match(/<div role="region" class="cc-compare" id="cc-fondue-configuration-compare"[\s\S]*?<!--\/cc-archive-comparison-->/g);
 assert.equal(block.length,1);const c=block[0];
 assert.equal((c.match(/<article>/g)||[]).length,3);
 for(const {slug} of group.specimens){
  assert.ok(c.includes(`href="${slug}.html"`));
  assert.ok(c.includes(`src="/img/archive-specimens/${slug}/view-1-small.webp"`));
 }
 assert.doesNotMatch(c,/Product|Offer|Catawiki/);
 assert.doesNotMatch(fs.readFileSync(path.join(root,'sitemap-archive.xml'),'utf8'),/cc-fondue-configuration-compare|reference-archive-fondue-sets/);
});
test('derived variants fail closed for repeated differences or unreviewed archive source',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cc-fondue-test-'));
 try{
  for(const name of ['public-photo-release.json',...group.specimens.map(s=>s.slug)])
   fs.cpSync(path.join(archive,name),path.join(tmp,name),{recursive:true});
  const edit=(fn)=>{const copy=structuredClone(src);fn(copy.groups[0]);fs.writeFileSync(path.join(tmp,'specimen-comparisons.json'),JSON.stringify(copy));};
  edit(()=>{});assert.equal(loadComparisons(tmp,root,registry).size,1);
  edit(g=>{g.specimens[1].difference=g.specimens[0].difference;});assert.throws(()=>loadComparisons(tmp,root,registry),/repeated.*variant/);
  edit(g=>{g.owner='archive-saucepans';});assert.throws(()=>loadComparisons(tmp,root,registry),/not in verified owner/);
  edit(()=>{});const id=group.specimens[0].slug;const pin=JSON.parse(fs.readFileSync(path.join(tmp,'public-photo-release.json')));pin.objects[id].record_sha256='0'.repeat(64);
  fs.writeFileSync(path.join(tmp,'public-photo-release.json'),JSON.stringify(pin));
  assert.throws(()=>loadComparisons(tmp,root,registry),/not in verified owner/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
