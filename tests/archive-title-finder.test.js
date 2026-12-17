'use strict';
const fs=require('node:fs'),{test}=require('node:test'),assert=require('node:assert/strict');
const {normalize,catalogue,find}=require('../js/archive-title-finder.js');
const origin='https://cookandcollect.eu';
test('archive title finder is local, accent insensitive, numeric exact and same-locale only',()=>{
 const title='Cocotte émaillée n° 29';
 const good='/fr/archive/ref-29.html',other='/fr/archive/ref-129.html';
 const results=catalogue('fr',[
  {name:title,url:origin+good},{name:'Cocotte émaillée 129',url:origin+other},{name:title,url:origin+good},
  {name:'External',url:'https://example.com'+good},
  {name:'Wrong language',url:origin+'/en/archive/ref-29.html'},
  {name:'Query',url:origin+good+'?x=1'},
  {name:'Unlisted',url:origin+'/fr/archive/no-public-link.html'}
 ],new Set([good,other,'/en/archive/ref-29.html']));
 assert.equal(normalize('Émaillée'),'emaillee');
 assert.equal(results.length,2);
 assert.deepEqual(find(results,'émail 29').map(x=>x.href),[good]);
 assert.deepEqual(find(results,''),[]);
 assert.deepEqual(find(results,'zzzz'),[]);
 assert.equal(find(Array(10).fill(results[0]),'cocotte').length,8);
});
for(const l of ['en','fr'])test(l+' finder enhances existing crawlable archive index only',()=>{
 const html=fs.readFileSync(l+'/archive/index.html','utf8');
 assert.match(html,/id="cc-archive-finder" hidden/);
 assert.match(html,/id="cc-archive-query" type="search"/);
 assert.match(html,/<p role="status"/);
 assert.match(html,/href="white-kettle-with-black-upright-handle-and-separate-lid-86ded97061.html"/);
 assert.match(html,/"@type":"ItemList"/);
 assert.ok(!fs.readFileSync('sitemap-archive.xml','utf8').includes('cc-archive-finder'));
});
