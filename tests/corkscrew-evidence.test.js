'use strict';
const fs=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {select,render,slug}=require('../scripts/pseo/corkscrew-evidence.cjs');
test('the three exact archived views are all required',()=>{
 assert.equal(select(__dirname+'/..').length,3);
 assert.equal(render('/missing-archive','en'),'');
 assert.equal(render(__dirname+'/..','nl'),'');
});
for(const l of ['en','fr'])test(l+' existing decorative guide has the complete archive-only corkscrew photo checklist',()=>{
 const file=l+'/guides/french-design-decorative-objects.html';
 const html=fs.readFileSync(file,'utf8');
 const block=html.match(/<section class="guide-section" id="cc-corkscrew-photo-check"[\s\S]+?<\/section>/)[0];
 assert.equal((block.match(/<img /g)||[]).length,3);
 assert.match(block,l==='en'?/cannot tell you whether it works/:/ne prouvent pas/);
 assert.ok(block.includes('../archive/'+slug+'.html'));
 assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+file+'"'));
 assert.ok(!fs.readFileSync('sitemap.xml','utf8').includes('#cc-corkscrew-photo-check'));
});
