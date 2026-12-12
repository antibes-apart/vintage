"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {test}=require("node:test");
const {connect}=require("../scripts/pseo/archive-release/related-archive-navigation.cjs");
const guide="/fr/guides/pieces-service-fondue-le-creuset-vintage.html",archive="/fr/archive/index.html";
const anchor="cc-fondue-configuration-compare";
const html=new Map([[guide,'<link rel="canonical" href="https://cookandcollect.eu'+guide+'"><main><article>g</article></main>'],
 [archive,'<link rel="canonical" href="https://cookandcollect.eu/fr/archive/"><main><div role="region" class="cc-compare" id="'+anchor+'">a</div><!--/cc-archive-comparison--></main>']]);
const isOwner=(h,p)=>h.includes('rel="canonical" href="https://cookandcollect.eu'+p+'"')&&!h.includes('noindex');
const build=h=>connect({read:p=>h.get(p),isOwner,esc:s=>s.replace(/&/g,'&amp;')});

test("reuses own-locale archive and guide without duplicating markers or changing canonicals",()=>{
 const a=build(html), b=build(a);
 assert.equal(a.size,2);
 assert.deepEqual(a,b);
 assert.match(a.get(guide),/\.\.\/archive\/#cc-fondue-configuration-compare/);
 assert.match(a.get(archive),/\.\.\/guides\/pieces-service-fondue-le-creuset-vintage\.html/);
 assert.equal(a.get(archive).match(/<!--cc-owner-bridge-->/g).length,1);
});
test("fails closed for missing owners, preview and wrong archive fragment",()=>{
 for (const [k,v] of [[guide,""],[guide,html.get(guide)+"noindex"],
  [archive,html.get(archive).replace(anchor,"cc-other")],[archive,html.get(archive).replace("fr/archive","en/archive")]]) {
  const x=new Map(html);x.set(k,v);
  assert.equal(build(x).size,0);
 }
});
test("actual production build links both existing guide intents to their same-language archive",()=>{
 for(const [lang,file] of [["fr","pieces-service-fondue-le-creuset-vintage.html"],["en","vintage-le-creuset-fondue-sets.html"]]){
  const g=fs.readFileSync(lang+"/guides/"+file,"utf8");
  const a=fs.readFileSync(lang+"/archive/index.html","utf8");
  assert.ok(g.includes('href="../archive/#'+anchor+'"'));
  assert.ok(a.includes('href="../guides/'+file+'"'));
  assert.ok(a.includes('id="'+anchor+'"'));
 }
});
