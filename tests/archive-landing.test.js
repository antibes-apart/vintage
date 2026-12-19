"use strict";
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {buildArchive,BRANDS,CATEGORIES}=require('../build-archive');
const {projection}=require('../scripts/pseo/archive-release/archive-graph.cjs');
const sourceDir=path.resolve(__dirname,'../archive');
const graph=path.join(sourceDir,'relationship-graph.json');
const config=JSON.parse(fs.readFileSync(graph,'utf8'));
const pins=JSON.parse(fs.readFileSync(path.join(sourceDir,'public-photo-release.json'),'utf8')).objects;
const slugs=['vintage-grill-plates-and-pans','vintage-table-food-warmers'];
const published=fs.readdirSync(sourceDir,{withFileTypes:true}).filter(x=>x.isDirectory())
 .map(x=>JSON.parse(fs.readFileSync(path.join(sourceDir,x.name,'info.json'),'utf8')));
const get=(file,all=published,objects=pins)=>projection(file,all,new Map(),objects,BRANDS,CATEGORIES);
const site='https://cookandcollect.eu';
const publicTitle='Related pieces in the shop';

test('one production renderer emits distinct bilingual comparison topics and archive backlinks',t=>{
 const outRoot=fs.mkdtempSync(path.join(os.tmpdir(),'cc-landings-'));
 t.after(()=>fs.rmSync(outRoot,{recursive:true,force:true}));
 const themes=get(graph).filter(g=>g.landing);
 assert.deepEqual(themes.map(x=>x.id),['archive-baking-serving-dishes','archive-cocottes','archive-frying-pans','kettle-spout-profiles',...slugs]);
 assert.ok(themes.every(x=>x.objects.length>=3));
 assert.deepEqual(themes.flatMap(x=>x.memberSlugs).length,new Set(themes.flatMap(x=>x.memberSlugs)).size);
 const read=(...parts)=>fs.readFileSync(path.join(outRoot,...parts),'utf8');
 // The production builder renders graph-owned legacy guide modules too.
 for (const lang of ['en','fr']) {
  fs.mkdirSync(path.join(outRoot,lang,'guides'),{recursive:true});
  fs.writeFileSync(path.join(outRoot,lang,'guides','vintage-french-champagne-buckets.html'),'<main></main>');
 }
 fs.cpSync(path.resolve(__dirname,'../img/archive-comparisons'),path.join(outRoot,'img/archive-comparisons'),{recursive:true});
 fs.cpSync(path.resolve(__dirname,'../img/archive-specimens'),path.join(outRoot,'img/archive-specimens'),{recursive:true});
 const options={sourceDir,outRoot,manifest:{items:[]}};
 buildArchive(options);
 const xml=read('sitemap-archive.xml');
 for(const g of themes)for(const lang of ['en','fr']){
  const route=lang+'/archive/'+g.landing.route;
  const html=read(route);
  assert.ok(html.includes('rel="canonical" href="'+site+'/'+route+'"'));
  for(const locale of ['en','fr']) assert.ok(html.includes('hreflang="'+locale+'" href="'+site+'/'+locale+'/archive/'+g.landing.route+'"'));
  assert.ok(xml.includes('<loc>'+site+'/'+route+'</loc>'));
  assert.match(html,lang==='en'?/Archive examples, not available for sale/:/Pièces d’archive, non disponibles à la vente/);
  assert.doesNotMatch(html,/<meta name="robots"[^>]+noindex|"@type":"Offer"|Related pieces in the shop/);
  assert.ok(read(lang,'archive','index.html').includes('href="'+g.landing.route+'"'));
  for(const o of g.objects) {
   assert.ok(html.includes('href="'+o.slug+'.html"'));
   assert.ok(read(lang,'archive',o.slug+'.html').includes('href="'+g.landing.route+'"'));
  }
 }
 const item={id:'grill-available-demo',title:'A grill',category:'Grill Pans',images:[],sold:false,directSale:true};
 options.manifest.items=[{...item,id:'frying-available-demo',category:'Skillets & Pans'},item,{...item,id:'grill-reserved-demo',reserved:true},{...item,id:'grill-sold-demo',sold:true},{...item,id:'other-demo',category:'Other'}];
 buildArchive(options);
 const inStock=read('en','archive','reference-'+slugs[0]+'.html');
 assert.ok(inStock.includes(publicTitle)&&inStock.includes('href="../collection/grill-available-demo.html"'));
 assert.doesNotMatch(inStock,/grill-reserved-demo|grill-sold-demo|other-demo/);
 const frying=read('en','archive','reference-archive-frying-pans.html');
 assert.doesNotMatch(frying,/archive-available|frying-available-demo/);
 assert.equal(read('sitemap-archive.xml'),xml);
 // Remove one actual already-authorized record, then add it back through the normal build.
 const target=themes.find(g=>g.id===slugs[0]).objects[0].slug;
 const subset=fs.mkdtempSync(path.join(os.tmpdir(),'cc-archive-subset-'));
 t.after(()=>fs.rmSync(subset,{recursive:true,force:true}));
 for(const name of fs.readdirSync(sourceDir).filter(x=>x!==target)) {
  fs.cpSync(path.join(sourceDir,name),path.join(subset,name),{recursive:true});
 }
 buildArchive({...options,sourceDir:subset});
 for(const lang of ['en','fr']){
  assert.ok(!read(lang,'archive','reference-'+slugs[0]+'.html').includes('href="'+target+'.html"'));
  assert.ok(!fs.existsSync(path.join(outRoot,lang,'archive',target+'.html')));
 }
 assert.ok(!read('sitemap-archive.xml').includes('/archive/'+target+'.html'));
 fs.cpSync(path.join(sourceDir,target),path.join(subset,target),{recursive:true});
 buildArchive({...options,sourceDir:subset});
 for(const lang of ['en','fr']){
  assert.ok(read(lang,'archive','reference-'+slugs[0]+'.html').includes('href="'+target+'.html"'));
  assert.ok(read(lang,'archive',target+'.html').includes('href="reference-'+slugs[0]+'.html"'));
 }
 assert.equal(read('sitemap-archive.xml'),xml);
});

test('one newly approved real record automatically enriches a family without config or URL changes',t=>{
 const group=get(graph).find(x=>x.id===slugs[0]);
 assert.ok(group.objects.length>3);
 const added=group.objects.find(x=>x.slug==='rectangular-grill-plate-diagonal-ribs')||group.objects[0];
 const without=published.filter(x=>x.slug!==added.slug);
 const previous=get(graph,without).find(x=>x.id===group.id);
 assert.equal(previous.landing.route,group.landing.route);
 assert.equal(previous.objects.length+1,group.objects.length);
 assert.ok(!previous.memberSlugs.includes(added.slug)&&group.memberSlugs.includes(added.slug));
 const allButPin={...pins};delete allButPin[added.slug];
 assert.deepEqual(get(graph,published,allButPin).find(x=>x.id===group.id).memberSlugs,previous.memberSlugs);
});

test('explicit existing-owner mapping suppresses competing standalone, and equivalent second landing is rejected',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cc-archive-intent-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const file=path.join(tmp,'graph.json');
 const configWithoutGallery={...config};
 delete configWithoutGallery.galleryOnly;
 const fixtureObjects=pinhub();
 const fixtureRecords=published.filter(x=>Object.hasOwn(fixtureObjects,x.slug)||!Object.hasOwn(pins,x.slug));
 function pinhub(){return Object.fromEntries(Object.entries(pins).filter(([,p])=>!p.gallery_owner));}
 const eligible=config.owners.find(x=>x.id===slugs[0]);
 fs.writeFileSync(file,JSON.stringify({...configWithoutGallery,owners:[{...eligible,guides:{fr:'existing.html',en:'existing.html'}}]}));
 const existing=get(file,fixtureRecords,fixtureObjects)[0];
 assert.ok(existing.guides);
 assert.equal(existing.landing,undefined);
 fs.writeFileSync(file,JSON.stringify({...configWithoutGallery,owners:[eligible,{...eligible,id:'duplicate-intent'}]}));
 assert.throws(()=>get(file,fixtureRecords,fixtureObjects),/Duplicate archive landing selector/);
 fs.writeFileSync(file,JSON.stringify({...configWithoutGallery,owners:[eligible]}));
 assert.throws(()=>get(file,[...fixtureRecords,{slug:'reference-'+eligible.id}],fixtureObjects),/collides with specimen route/);
});

test('reviewed gallery profiles require exact owner and photo pins',()=>{
 const {selectProfileGroups}=require('../scripts/pseo/archive-release/gallery-profile-groups.cjs');
 const themes=get(graph);
 const owner='archive-frying-pans';
 const outRoot=path.resolve(__dirname,'..');
 const groups=selectProfileGroups(sourceDir,outRoot,themes,pins);
 const [profile]=groups.get(owner);
 assert.equal(profile.records.length,2);
 const fondue=groups.get('archive-fondue-sets');
 assert.deepEqual(fondue.map(group=>group.records.length),[4,2]);
 assert.equal(new Set(fondue.flatMap(group=>group.records.map(record=>record.slug))).size,6);
 const baking=groups.get('archive-baking-serving-dishes');
 assert.deepEqual(baking.map(group=>group.records.length),[2,3,3,2]);
 assert.deepEqual(groups.get('le-creuset-baking-dishes').map(group=>group.records.length),[3,3]);
 assert.ok(baking.every(group=>group.description.en&&group.description.fr));
 const childId=groups.get('le-creuset-baking-dishes')[0].records[0].slug;
 const childPin=pins[childId];
 const missingFull={...pins,[childId]:{...childPin,assets:childPin.assets.filter(a=>a.path.includes('-small.'))}};
 assert.throws(()=>selectProfileGroups(sourceDir,outRoot,themes,missingFull),/requires its reviewed record and image/);
 const id=baking[0].records[0].slug;
 const drifted={...pins,[id]:{...pins[id],assets:[]}};
 assert.throws(()=>selectProfileGroups(sourceDir,outRoot,themes,drifted),/requires its reviewed record and image/);
});

test('kettle spout pair needs three independently pinned spout observations',()=>{
 const owner='kettle-spout-profiles';
 const cohort=get(graph).find(g=>g.id===owner);
 const edges=config.typedEdges.filter(e=>e.value==='kettle-spout-profile');
 assert.deepEqual(cohort.memberSlugs,edges.map(e=>e.specimen).sort());
 assert.equal(cohort.memberSlugs.length,3);
 assert.equal(cohort.landing.archiveOnly,true);
 for(const edge of edges){
  const original=pins[edge.specimen];
  for(const changed of [{...original,record_sha256:'0'.repeat(64)}, {...original,assets:original.assets.filter(a=>a.path!==edge.evidence.asset.path)}]){
   assert.ok(!get(graph,published,{...pins,[edge.specimen]:changed}).some(g=>g.id===owner));
  }
 }
});
