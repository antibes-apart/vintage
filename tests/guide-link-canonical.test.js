'use strict';
const fs=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const site='https://cookandcollect.eu';
const jsonLd=html=>[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
for(const lang of ['en','fr']){
 test(lang+' guide homepage and index links target the existing canonical paths',()=>{
  const home=lang==='fr'?'/fr/index.html':'/';
  for(const name of ['index.html','le-creuset-dating-guide.html']){
   const html=fs.readFileSync(lang+'/guides/'+name,'utf8');
   assert.ok(html.includes('href="'+home+'" class="logo"'));
   assert.ok(html.includes('href="/'+lang+'/guides/"'));
   assert.ok(!html.includes('href="index.html"'));
   const graph=jsonLd(html).flatMap(x=>x['@graph']??[x]);
   const breadcrumbs=graph.find(x=>x['@type']==='BreadcrumbList');
   assert.equal(breadcrumbs.itemListElement[0].item,site+home);
   if(name==='index.html'){
    const list=graph.find(x=>x['@type']==='ItemList');
    assert.ok(list.itemListElement.every(x=>x.url.startsWith(site+'/'+lang+'/guides/')));
   }else assert.equal(breadcrumbs.itemListElement[1].item,site+'/'+lang+'/guides/');
  }
 });
}
