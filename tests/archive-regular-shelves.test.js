'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const {archiveAlternatives}=require('../scripts/pseo/archive-release/commerce.cjs');
const source=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
const records=new Map(source.items.map(x=>[x.id,x]));
const curated=new Set((source.selection??[]).map(x=>x.id));
for(const lang of ['en','fr'])test(lang+' public archive shelves exclude every Curated link without rewriting the sales catalogue',()=>{
 const folder=path.join(root,lang,'archive');
 let shelves=0;
 for(const f of fs.readdirSync(folder).filter(x=>x.endsWith('.html'))){
  const html=fs.readFileSync(path.join(folder,f),'utf8');
  const present=html.match(/<section class="archive-available"[\s\S]+?<\/section>/)?.[0];
  if(!present)continue;
  shelves++;
  const ids=[...present.matchAll(/href="\.\.\/collection\/([a-z0-9-]+)\.html"/g)].map(m=>m[1]);
  assert.ok(ids.length>0&&ids.length<=4);
  for(const id of ids){
   const item=records.get(id);
   assert.ok(item&&!curated.has(id)&&item.curated!==true,id);
   assert.ok(archiveAlternatives({category:item.category},source,()=>false,1000).some(x=>x.id===id),id);
  }
  assert.doesNotMatch(present,/item-price|data-cc-stock="available"/);
 }
 assert.ok(shelves>0);
});
