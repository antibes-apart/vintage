"use strict";
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const {test}=require('node:test');
const root=path.join(__dirname,'..');
const base='https://cookandcollect.eu';
const pairs={
 'reference-archive-cocottes.html':'cc-cocotte-lid-compare',
 'reference-archive-frying-pans.html':'cc-frying-pan-base-compare',
 'reference-archive-baking-serving-dishes.html':'cc-baking-compare'
};
const read=(lang,file)=>fs.readFileSync(path.join(root,lang,'archive',file),'utf8');
const entries=[...fs.readFileSync(path.join(root,'sitemap-archive.xml'),'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
for(const l of ['fr','en'])test(l+' archive hub keeps direct specimen discovery and portable deep links',()=>{
  const hub=read(l,'index.html');
  for(const url of entries.filter(u=>u.includes('/'+l+'/archive/'))){
    const file=url.split('/').pop();
    if(file)a.ok(hub.includes(`href="${file}"`),`Missing server-rendered discovery link for ${file}`);
  }
  for(const [route,fragment] of Object.entries(pairs)){
    const category=read(l,route);
    a.ok(hub.includes(`id="${fragment}" class="archive-legacy-link" href="${route}#${fragment}"`));
    a.ok(!hub.includes(`class="cc-compare" id="${fragment}"`));
    a.ok(category.includes(`class="cc-compare" id="${fragment}"`));
    a.ok(category.includes(`rel="canonical" href="${base}/${l}/archive/${route}"`));
    const other=l==='en'?'fr':'en';
    a.ok(category.includes(`hreflang="${other}" href="${base}/${other}/archive/${route}"`));
    a.ok(entries.includes(`${base}/${l}/archive/${route}`));
    a.doesNotMatch(category,/meta name="robots"[^>]+noindex|"@type":"Offer"/i);
    a.ok(category.includes('href="./"'));
  }
  a.equal(new Set(entries).size,entries.length);
});
