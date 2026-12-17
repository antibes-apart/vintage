'use strict';
const fs=require('node:fs'),{test}=require('node:test'),assert=require('node:assert/strict');
const {normalize,catalogue,find,matches,readFacets}=require('../js/archive-title-finder.js');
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

test('faceted search works without text and keeps exact numerals and letters',()=>{
 const rows=[
  {name:'Cocotte 129',terms:['cocotte','129'],type:'cocottes',group:'le-creuset',href:'/129'},
  {name:'Cocottes 29',terms:['cocottes','29'],type:'cocottes',group:'le-creuset',href:'/prefix'},
  {name:'Cocotte 29',terms:['cocotte','29'],type:'cocottes',group:'cousances',href:'/exact'},
  {name:'Cocotte d',terms:['cocotte','d'],type:'cocottes',group:'cousances',href:'/letter'},
  {name:'Cocotte doufeu',terms:['cocotte','doufeu'],type:'cocottes',group:'cousances',href:'/word'},
  {name:'Terrine 29',terms:['terrine','29'],type:'terrines',group:'other',href:'/terrine'}
 ];
 const refs=result=>result.map(x=>x.href);
 assert.deepEqual(refs(matches(rows,'cocotte 29')),['/exact','/prefix']);
 assert.deepEqual(refs(matches(rows,'29',{type:'terrines'})),['/terrine']);
 assert.deepEqual(refs(matches(rows,'',{type:'cocottes',group:'cousances'})),['/exact','/letter','/word']);
 assert.deepEqual(refs(matches(rows,'d',{group:'cousances'})),['/letter']);
 for(const q of ['','d','§','a'.repeat(81)])assert.deepEqual(matches(rows,q),[]);
 assert.deepEqual(matches(rows,'?',{type:'terrines'}),[]);
 assert.equal(normalize('Œillet, cœur d’été'),'oeillet coeur d ete');
});

test('facets cannot add a URL and reject duplicate and unknown rows',()=>{
 const el={textContent:JSON.stringify([
  ['real','cocottes','other'],['twice','cocottes','other'],['twice','cocottes','other'],
  ['unlinked','cocottes','other'],['unknown','no-such-category','other'],['../shop','cocottes','other']
 ])};
 const options=(...v)=>({options:v.map(value=>({value}))});
 const facets=readFacets(el,options('','cocottes'),options('','other'),'fr');
 assert.deepEqual([...facets.keys()],['/fr/archive/real.html','/fr/archive/unlinked.html']);
 const item=slug=>({url:origin+'/fr/archive/'+slug+'.html',name:'A title'});
 const rows=catalogue('fr',['real','unlinked','twice','unknown'].map(item),
  new Set(['/fr/archive/real.html','/fr/archive/twice.html','/fr/archive/unknown.html']),facets);
 assert.deepEqual(matches(rows,'',{type:'cocottes'}).map(x=>x.href),['/fr/archive/real.html']);
});

for(const l of ['en','fr'])test(l+' facet projection adds only the existing archive collection scope',()=>{
 const html=fs.readFileSync(l+'/archive/index.html','utf8');
 const data=JSON.parse(html.match(/<script id="cc-archive-finder-data" type="application\/json">([^<]+)<\/script>/)[1]);
 const schemas=[...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m=>JSON.parse(m[1]));
 const owner=schemas.find(x=>x['@type']==='CollectionPage').mainEntity.itemListElement;
 assert.equal(data.length,owner.length);
 assert.deepEqual(data.map(x=>x[0]),owner.map(x=>x.url.split('/').pop().replace(/\.html$/,'')));
 const known=new Set([...html.matchAll(/href="([a-z0-9][a-z0-9-]+\.html)"/g)].map(m=>'/'+l+'/archive/'+m[1]));
 assert.equal(catalogue(l,owner,known).length,owner.length);
 assert.ok(data.every(x=>x.length===3&&x.every(y=>typeof y==='string'&&/^[a-z0-9-]+$/.test(y))));
});

test('gallery rows accept only the existing archive fragment form and reject duplicate targets',()=>{
 const {galleryCatalogue}=require('../js/archive-title-finder.js');
 const element=(href,title='Titre émaillé 29',type='cocottes',group='other')=>({
  getAttribute:()=>href,textContent:title,dataset:{ccGalleryType:type,ccGalleryGroup:group}
 });
 const root='/fr/archive/';
 const items=[element('#cc-archive-gallery-inline'),element('canonical.html#cc-archive-gallery-outside'),
  element('#cc-archive-gallery-pair'),element('canonical.html#cc-archive-gallery-pair'),
  element('../shop.html#cc-archive-gallery-pretender'),element('/en/archive/#cc-archive-gallery-other'),
  element('canonical.html?x=1#cc-archive-gallery-query'),element('#id'),element('sold.html')];
 for(const endpoint of [root,root+'index.html']){
  const rows=galleryCatalogue('fr',items,origin+endpoint,new Set(['cocottes']),new Set(['other']));
  assert.deepEqual(rows.map(x=>x.href),[root+'#cc-archive-gallery-inline',root+'canonical.html#cc-archive-gallery-outside']);
  assert.ok(rows.every(x=>x.gallery));
  assert.equal(matches(rows,'emaille 29',{type:'cocottes',group:'other'}).length,2);
  assert.equal(matches(rows,'129',{type:'cocottes'}).length,0);
 }
});

for(const l of ['en','fr'])test(l+' finder admits each existing gallery-only target with a searchable title',()=>{
 const {galleryCatalogue}=require('../js/archive-title-finder.js');
 const expected=Object.keys(require('../archive/relationship-graph.json').galleryOnly).sort();
 const html=fs.readFileSync(l+'/archive/index.html','utf8');
 const block=html.match(/<section id="cc-archive-gallery-directory"[\s\S]+?<\/section>/)[0];
 const anchors=[...block.matchAll(/<a href="([^"]*)" data-cc-gallery-type="([^"]*)" data-cc-gallery-group="([^"]*)">([^<]+)<\/a>/g)]
  .map(([,href,type,group,title])=>({getAttribute:()=>href,textContent:title,dataset:{ccGalleryType:type,ccGalleryGroup:group}}));
 const rows=galleryCatalogue(l,anchors,origin+'/'+l+'/archive/',new Set(anchors.map(a=>a.dataset.ccGalleryType)),
  new Set(anchors.map(a=>a.dataset.ccGalleryGroup)));
 assert.deepEqual(rows.map(x=>x.href.split('#cc-archive-gallery-')[1]).sort(),expected);
 assert.ok(rows.every(x=>x.title&&x.type&&x.group));
 assert.match(html,/id="cc-archive-photos-option" hidden/);
 assert.ok(!fs.readFileSync('sitemap-archive.xml','utf8').includes('#cc-archive-gallery-'));
});
