'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{test}=require('node:test');
const {pairs,snippetLabels}=require('../scripts/pseo/archive-release/baking-listed-views.cjs');
const top=path.resolve(__dirname,'..');
const rows=pairs.flatMap(g=>g.views.map(([s])=>require('../archive/'+s+'/info.json')));
const accepted=pairs.map(g=>({...g,views:g.views.map(([slug,,,en,fr])=>({slug,en,fr}))}));
test('a bilingual pair fails closed on a duplicate peer, conflicting destination or absent reviewed evidence',()=>{
 assert.equal(snippetLabels(accepted,rows).size,4);
 assert.equal(snippetLabels([],rows).size,0);
 const extra={...rows[0],slug:'other-same-baking-title'};
 assert.equal(snippetLabels(accepted,[...rows,extra]).size,2);
 const conflicts={...rows[0],slug:'other-same-final-title',en:{...rows[0].en,title:rows[0].en.title+' · ochre centre underneath'},fr:{...rows[0].fr,title:'Autre titre'}};
 assert.equal(snippetLabels(accepted,[...rows,conflicts]).size,2);
 assert.equal(snippetLabels(accepted,rows.filter(x=>x.slug!==rows[1].slug)).size,2);
});
for(const lang of ['en','fr'])test(lang+' specimen metadata changes use the same headline as the page and preserve archive identity',()=>{
 const labels=snippetLabels(accepted,rows);
 for(const row of rows){
  const {slug}=row, uri='/'+lang+'/archive/'+slug+'.html';
  const page=fs.readFileSync(path.join(top,uri.slice(1)),'utf8');
  const label=labels.get(slug)[lang];
  assert.ok(page.includes('<h1 class="item-title">'+label.title+'</h1>'));
  assert.ok(page.includes('<title>'+label.title+' | Cook &amp; Collect</title>'));
  assert.ok(page.includes('rel="canonical" href="https://cookandcollect.eu'+uri+'"'));
  assert.match(page,/archive-not-for-sale/);
  const article=[...page.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m=>JSON.parse(m[1])).find(x=>x['@type']==='Article');
  assert.equal(article.headline,label.title);
  assert.equal(article.description,label.meta_description);
 }
});
