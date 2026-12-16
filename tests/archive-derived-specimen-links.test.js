"use strict";
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),archive=path.join(root,'archive');
const {loadLinks}=require('../scripts/pseo/archive-release/specimen-comparison-links.cjs');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('each of the three photographed fondue examples links back to the actual bilingual archive comparison',()=>{
 const slugs=[
  'black-fondue-pot-with-stand-and-wood-handled-forks-712fc57123',
  'blue-fondue-pot-with-a-stand-and-separate-forks-8d33cad355',
  'yellow-fondue-pot-with-a-black-stand-and-forks-5fbceda139'
 ];
 for(const l of ['en','fr']){
  const prefix='/'+l+'/archive/';
  const hub=read(prefix+'index.html');
  const blocks=hub.split('class="cc-compare" id="cc-fondue-configuration-compare"');
  assert.equal(blocks.length,2);
  assert.match(blocks[0],/<details id="browse-archive-fondue-sets"[^>]*>[^]*$/);
  for(const slug of slugs){
   assert.ok(blocks[1].split('<!--/cc-archive-comparison-->')[0].includes('href="'+slug+'.html"'));
   const route=prefix+slug+'.html',html=read(route);
   assert.equal((html.match(/class="archive-section archive-contextual-comparison"/g)||[]).length,1);
   assert.equal((html.match(/href="index.html#cc-fondue-configuration-compare"/g)||[]).length,1);
   assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu'+route+'"'));
   assert.ok(html.includes('archive-not-for-sale'));
  }
  assert.doesNotMatch(read(prefix+'nomar-cast-iron-fondue-set-with-floral-motif-c719f0.html'),/href="index.html#cc-fondue-configuration-compare"/);
 }
});

test('automatic links require an exact member, matching released photo, translated caption and an active owner',()=>{
 const slug='object-a',owner='test-owner',file='/img/archive-specimens/object-a/view-1-small.webp',sha='a'.repeat(64);
 const item={slug},theme={id:owner,objects:[item]};
 const card={specimen:slug,views:[{path:file,sha256:sha}]};
 const lf=t=>({title:t,cards:[{captions:[t]}]});
 const block={id:'cc-test-id',cards:[card],copy:{en:lf('English'),fr:lf('Français')}};
 const pin={record_sha256:'b'.repeat(64),assets:[{path:file,sha256:sha}]};
 const links=(t=theme,b=block,p=pin)=>loadLinks(archive,[t],new Map([[owner,b]]),{[slug]:p});
 assert.equal(links().get(slug)[0].route,'index.html#cc-test-id');
 assert.equal(links({...theme,landing:{route:'reference-test-owner.html'}}).get(slug)[0].route,'reference-test-owner.html#cc-test-id');
 for(const t of [{...theme,objects:[]},{...theme,objects:[{...item,shop_item:'listing-1'}]},{...theme,parent:'missing'}])
  assert.equal(links(t).has(slug),false);
 for(const p of [{...pin,gallery_owner:'a'},{...pin,assets:[]},{...pin,assets:[{path:file,sha256:'c'.repeat(64)}]}])
  assert.equal(links(theme,block,p).has(slug),false);
 for(const b of [{...block,cards:[{views:[card.views[0]]}]},{...block,cards:[card,card]}, {...block,copy:{en:block.copy.en,fr:lf('')}}]){
  const values=links(theme,b).get(slug)??[];
  assert.equal(values.length,b.cards.length===2?1:0);
 }
});
