'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const publicUrl='https://chatgpt.com/b/cookandcollect-eu';
for (const [locale, label] of [['fr','Poser une question à Cook &amp; Collect dans ChatGPT'],['en','Ask Cook &amp; Collect in ChatGPT']]) {
 test(locale+': existing guides hub has one localized, script-free public agent link',()=>{
  const read=(file)=>fs.readFileSync(path.join(__dirname,'..',locale,'guides',file),'utf8');
  const html=read('index.html');
  assert.equal(html.split(publicUrl).length-1,1);
  assert.ok(html.includes('<p class="guide-intro" data-cc-business-agent><a href="'+publicUrl+'">'+label+'</a></p>'));
  assert.ok(html.indexOf('data-cc-business-agent')<html.indexOf('<section class="guide-index-grid"'));
  assert.ok(html.includes('<link rel="canonical" href="https://cookandcollect.eu/'+locale+'/guides/">'));
  for(const lang of ['fr','en']) assert.ok(html.includes('hreflang="'+lang+'" href="https://cookandcollect.eu/'+lang+'/guides/"'));
  assert.doesNotMatch(read('le-creuset-dating-guide.html'),/data-cc-business-agent/);
 });
}
