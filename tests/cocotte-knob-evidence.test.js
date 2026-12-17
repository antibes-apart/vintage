'use strict';
const fs=require('node:fs'),{test}=require('node:test'),assert=require('node:assert/strict');
const {select,render,rows}=require('../scripts/pseo/cocotte-knob-evidence.cjs');
test('the two replacement knob examples require exact archived screw views',()=>{
 assert.equal(select('.').length,2);
 assert.equal(render('/missing-catalogue','en'),'');
 assert.equal(render('.','nl'),'');
});
for(const l of ['en','fr'])test(l+' existing checklist gives a separate buyer workflow for the lid knob with exact photos',()=>{
 const html=fs.readFileSync(l+'/guides/vintage-cocotte-photo-checklist.html','utf8');
 const block=html.match(/<section class="guide-section" id="cc-cocotte-knob-check"[\s\S]+?<\/section>/)[0];
 assert.equal((block.match(/<img /g)||[]).length,2);
 assert.match(block,l==='en'?/thread pitch/:/pas et la longueur/);
 for(const p of rows){
  assert.ok(block.includes(p.photo.slice(0,8)+'-800.jpg'));
  assert.ok(block.includes('../archive/'+p.slug+'.html'));
 }
 assert.doesNotMatch(block,/\d+\s*(mm|cm)\b|stock|€/i);
});
