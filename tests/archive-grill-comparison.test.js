"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {test}=require("node:test");
const root=path.join(__dirname,".."), host="https://cookandcollect.eu";
const grill="reference-vintage-grill-plates-and-pans.html";
const warmers="reference-vintage-table-food-warmers.html";
for(const l of ["en","fr"]){
 test(l+" scoped grill comparison adds three examples and four images without a new route",()=>{
  const read=f=>fs.readFileSync(path.join(root,l,"archive",f),"utf8");
  const file=read(grill), hub=read("index.html"), colder=read(warmers);
  const g=file.match(/<div role="region" class="cc-compare" id="cc-grill-compare"[\s\S]*?<!--\/cc-archive-comparison-->/g);
  assert.equal(g.length,1);
  assert.equal((g[0].match(/<article>/g)||[]).length,3);
  assert.equal((g[0].match(/<img /g)||[]).length,4);
  assert.match(g[0],/archive-comparisons\/vintage-grill-plates-and-pans\//);
  assert.doesNotMatch(g[0],/Product|Offer|Catawiki|data:image/);
  assert.doesNotMatch(hub+colder,/class="cc-compare" id="cc-grill-compare"/);
  assert.match(hub,/id="cc-baking-compare"/);
  assert.ok(file.includes(`rel="canonical" href="${host}/${l}/archive/${grill}"`));
  assert.ok(file.includes(`hreflang="${l==="fr"?"en":"fr"}" href="${host}/${l==="fr"?"en":"fr"}/archive/${grill}"`));
  assert.doesNotMatch(file,/<meta name="robots"[^>]+noindex/i);
 });
}
