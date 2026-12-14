'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const read=path=>fs.readFileSync(path,'utf8');
for(const lang of ['en','fr']){
 test(lang+' dating links follow the intro before the dating steps',()=>{
  const html=read(lang+'/guides/le-creuset-dating-guide.html');
  if(html.includes('data-cc-cro-pilot=')){
   assert.match(html,/<p class="guide-intro">[^<]+<\/p>\s*<p class="cc-cro-actions" data-dating-quick-links>/);
   assert.ok(html.includes('data-cc-cro-fallback href="'+(lang==='fr'?'/fr/':'/')+'"'));
   assert.equal((html.match(/data-cc-cro-mount=/g)||[]).length,4);
   assert.doesNotMatch(html,/data-cc-cro-slot=|cc-cro-demo|guide-shop-grid/);
  } else {
   assert.match(html,/<p class="guide-intro">[^<]+<\/p>\s*<p class="guide-shop-links" data-dating-quick-links>/);
   const stockAnchor=lang==='fr'?'pieces-disponibles':'le-creuset-stock';
   assert.ok(html.includes('vintage-le-creuset.html#'+stockAnchor+'"'));
  }
  assert.match(html,/reference-archive-cocottes\.html#cc-cocotte-lid-compare/);
  const stockAnchor=lang==='fr'?'pieces-disponibles':'le-creuset-stock';
  assert.match(html,/id="dating-step-8"/);
  assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/guides/le-creuset-dating-guide.html"'));
  for(const alt of ['en','fr']) assert.ok(html.includes('hreflang="'+alt+'" href="https://cookandcollect.eu/'+alt+'/guides/le-creuset-dating-guide.html"'));
  assert.doesNotMatch(html,/data-item-id="[^"]*cousances/);
  const index=read(lang+'/guides/index.html');
  assert.match(index,/data-guide-archive-link><a href="\.\.\/archive\/reference-archive-cocottes\.html"/);
  const shop=read(lang+'/shop/vintage-le-creuset.html');
  assert.ok(shop.includes('id="'+stockAnchor+'"'));
  assert.match(shop,/href="\.\.\/archive\/reference-archive-cocottes\.html"/);
 });
}
