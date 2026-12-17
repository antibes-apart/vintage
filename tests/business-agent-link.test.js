'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const routes=["/","/en/index.html","/fr/index.html","/en/guides/","/fr/guides/","/en/archive/reference-archive-cocottes.html","/fr/archive/reference-archive-cocottes.html","/en/collection/vintage-le-creuset-cast-iron-cocotte-rare-floral-d.html","/fr/collection/vintage-le-creuset-cast-iron-cocotte-rare-floral-d.html"];
const url='https://chatgpt.com/b/cookandcollect-eu';

for (const route of routes) {
  test(route+': official agent link appears once, inside the existing site navigation',()=>{
    const file=route.slice(1)+(route.endsWith('/')?'index.html':'');
    const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
    assert.equal(html.split(url).length-1,1);
    const nav=html.match(/<ul class="nav-links">([\s\S]*?)<\/ul>/)?.[1];
    assert.ok(nav);
    assert.ok(nav.includes('<li data-cc-business-agent><a href="'+url+'">ChatGPT</a></li>'));
    assert.match(html,/<link rel="canonical"/);
  });
}
