"use strict";
const fs=require("node:fs"),path=require("node:path"),a=require("node:assert/strict");
const {test}=require("node:test");
const root=path.join(__dirname,".."), host="https://cookandcollect.eu";
const targets=[
 ["cc-grill-compare","reference-vintage-grill-plates-and-pans.html",3,4],
 ["cc-warmer-base-compare","reference-vintage-table-food-warmers.html",2,4],
 ["cc-cocotte-lid-compare","reference-archive-cocottes.html",3,3],
 ["cc-frying-pan-base-compare","reference-archive-frying-pans.html",5,7],
 ["cc-saucepan-marks-compare","index.html",5,6]
];
for(const l of ["en","fr"])test(l+" step 3 modules are scoped to their category routes",()=>{
 const other=l==="en"?"fr":"en";
 const routes=new Set(targets.map(x=>x[1]));a.equal(routes.size,5);
 for(const [id,file,cards,pics] of targets){
  const read=f=>fs.readFileSync(path.join(root,l,"archive",f),"utf8");
  const s=read(file).split('<div role="region" class="cc-compare" id="'+id+'"');
  a.equal(s.length,2);
  const piece=s[1].split('<!--/cc-archive-comparison-->')[0];
  a.equal((piece.match(/<article>/g)||[]).length,cards);
  a.equal((piece.match(/<img /g)||[]).length,pics);
  a.doesNotMatch(piece,/Product|Offer|Catawiki|data:image/);
  if(id==="cc-frying-pan-base-compare"){
   for(const specimen of [
    "orange-frying-pan-with-a-single-pouring-lip-db7d5374aa",
    "orange-lidded-saucepan-with-an-exposed-pouring-lip-47d28078de",
    "orange-round-ribbed-pan-twin-pouring-lips"
   ])a.ok(piece.includes('href="'+specimen+'.html"'),specimen);
  }
  if(id==="cc-saucepan-marks-compare"){
   for(const specimen of [
    "grey-lidded-saucepan-with-a-straight-handle-baf6c0564b",
    "pale-saucepan-with-red-loop-ended-handle-e9d6a8088f"
   ])a.ok(piece.includes('href="'+specimen+'.html"'),specimen);
  }
  const slug=file==="index.html"?"":file;
  const html=s.join('');
  a.ok(html.includes('rel="canonical" href="'+host+'/'+l+'/archive/'+slug+'"'));
  a.ok(html.includes('hreflang="'+other+'" href="'+host+'/'+other+'/archive/'+slug+'"'));
  a.doesNotMatch(html,/<meta name="robots"[^>]+noindex/i);
  for(const otherRoute of routes)if(otherRoute!==file)a.ok(!read(otherRoute).includes('<div role="region" class="cc-compare" id="'+id+'"'));
 }
});
