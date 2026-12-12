"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {loadComparisons}=require("../scripts/pseo/archive-release/comparison-blocks.cjs");
const root=path.join(__dirname,".."), source=path.join(root,"archive");
const owner="le-creuset-baking-dishes", block="cc-baking-compare";
const base="https://cookandcollect.eu";
const input=JSON.parse(fs.readFileSync(path.join(source,"comparisons.json"),"utf8"));
input.groups=input.groups.filter(group=>group.owner===owner);
for(const [l,other] of [["fr","en"],["en","fr"]]){
 test(l+" comparison is rendered once in the baking category and keeps copyright-reviewed six views",()=>{
  const text=fs.readFileSync(path.join(root,l,"archive","reference-archive-baking-serving-dishes.html"),"utf8");
  const ownerStart=text.indexOf('id="'+owner+'"'), start=text.indexOf('<div role="region" class="cc-compare" id="'+block+'"'), end=text.indexOf("<!--/cc-archive-comparison-->",start);
  assert.ok(ownerStart>=0&&start>ownerStart&&end>start);
  assert.equal((text.match(/id="cc-baking-compare"/g)||[]).length,1);
  const c=text.slice(start,end);
  assert.equal((c.match(/<article>/g)||[]).length,4);
  assert.equal((c.match(/<img /g)||[]).length,6);
  assert.equal((c.match(/<dt>/g)||[]).length,3);
  assert.match(c,/28/);
  assert.ok(!c.includes('data:image')&&!c.includes('Privé')&&!c.includes('Private preview'));
  assert.ok(text.includes(`rel="canonical" href="${base}/${l}/archive/reference-archive-baking-serving-dishes.html"`)&&text.includes(`hreflang="${other}" href="${base}/${other}/archive/reference-archive-baking-serving-dishes.html"`));
  assert.doesNotMatch(text,/<meta name="robots"[^>]+noindex/i);
 });
}
test("comparison does not create an indexable URL or offer",()=>{
 const xml=fs.readFileSync(path.join(root,"sitemap-archive.xml"),"utf8");
 assert.doesNotMatch(xml,/cc-baking-compare|archive-comparisons/);
 for(const l of ["en","fr"]){
  const files=fs.readdirSync(path.join(root,l,"archive"));
  assert.ok(!files.includes(block+".html"));
  const text=fs.readFileSync(path.join(root,l,"archive","reference-archive-baking-serving-dishes.html"),"utf8");
  const piece=text.split('<div role="region" class="cc-compare"')[1].split('<!--/cc-archive-comparison-->')[0];
  assert.doesNotMatch(piece,/Product|Offer|purchase|acheter/i);
 }
});
test("fails closed on a missing owner, unsafe path, or photo with modified bytes",()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"cc-comp-test-"));
 try{
  const f=path.join(dir,"comparisons.json");
  const reset=()=>{fs.writeFileSync(f,JSON.stringify(input));};
  reset();assert.throws(()=>loadComparisons(dir,root,[]),/owner/);
  const list=[{id:owner}];
  const check=fn=>{const d=structuredClone(input);fn(d.groups[0].cards[0].views[0]);fs.writeFileSync(f,JSON.stringify(d));};
  check(a=>a.path="/img/../private.webp");assert.throws(()=>loadComparisons(dir,root,list),/invalid comparison asset/);
  check(a=>a.sha256="0".repeat(64));assert.throws(()=>loadComparisons(dir,root,list),/asset bytes changed/);
  reset();assert.equal(loadComparisons(dir,root,list).size,1);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
