'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const {select,groups}=require('../scripts/pseo/archive-release/archive-duplicate-snippets.cjs');
const top=path.resolve(__dirname,'..'),sourceDir=path.join(top,'archive');
const pins=require('../archive/public-photo-release.json').objects;
const records=groups.flat().map(([slug])=>JSON.parse(fs.readFileSync(path.join(sourceDir,slug,'info.json'),'utf8')));
test('published image and record pins resolve only two real duplicate-title cohorts',()=>{
 const all=select({records,pins,sourceDir,outRoot:top});
 assert.equal(all.size,5);
 for(const l of ['en','fr'])assert.equal(new Set([...all.values()].map(x=>x[l].title)).size,5);
 const [slug]=groups[0][0];
 const altered=select({records,pins,sourceDir,outRoot:top,read:f=>f.includes(slug)&&f.endsWith('.webp')?Buffer.from('changed view'):fs.readFileSync(f)});
 assert.equal(altered.size,3);
 assert.ok(groups[0].every(([s])=>!altered.has(s)));
});
for(const l of ['en','fr'])test(l+' document and visible archive titles agree without changing canonical routes',()=>{
 const selected=select({records,pins,sourceDir,outRoot:top});
 for(const [slug,labels] of selected){
  const html=fs.readFileSync(path.join(top,l,'archive',slug+'.html'),'utf8'),row=labels[l];
  assert.ok(html.includes('<title>'+row.title+' | Cook &amp; Collect</title>'));
  assert.ok(html.includes('<h1 class="item-title">'+row.title+'</h1>'));
  assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+l+'/archive/'+slug+'.html"'));
  const schemas=[...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m=>JSON.parse(m[1]));
  const article=schemas.find(x=>x['@type']==='Article');
  assert.equal(article.headline,row.title);
  assert.equal(article.description,row.meta_description);
  assert.match(html,/archive-not-for-sale/);
 }
});
