'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const site='https://cookandcollect.eu';
const ns='https://cookandcollect.eu';
for(const lang of ['en','fr'])test(lang+' public specimen navigation points to the canonical archive directory',()=>{
 const stem=lang+'/archive/',hub=fs.readFileSync(stem+'index.html','utf8');
 assert.ok(hub.includes('rel="canonical" href="'+site+'/'+stem+'"'));
 for(const code of ['en','fr'])assert.ok(hub.includes('<option value="../../'+code+'/archive/"'));
 const schemas=[...hub.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m=>JSON.parse(m[1]));
 const references=schemas.find(x=>x['@type']==='CollectionPage').mainEntity.itemListElement;
 assert.ok(references.length>0);
 for(const {url} of references){
  const u=new URL(url);assert.equal(u.origin,ns);
  const html=fs.readFileSync(path.resolve(u.pathname.slice(1)),'utf8');
  assert.match(html,/<a href="\.\/" class="back-link">/);
  assert.match(html,/<nav class="breadcrumbs"[\s\S]+?<li><a href="\.\/">[\s\S]+?<\/nav>/);
  assert.doesNotMatch(html,/<a href="index\.html" class="back-link">/);
 }
});
