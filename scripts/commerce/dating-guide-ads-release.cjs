"use strict";
const fs=require("node:fs"),path=require("node:path");
const {eligibleProducts,publishedStockSnapshot}=require("./internal-ads.cjs");
const {shopCTA,shop,localized}=require("./internal-ads-view.cjs");

const shapeEvidence=require("./shape-stock-evidence.json");
const FILENAME="le-creuset-dating-guide.html";
function once(html,re,fn) {
  if([...html.matchAll(new RegExp(re.source,"g"))].length!==1)throw Error("Dating pilot boundary changed: "+re);
  return html.replace(re,fn);
}
function releaseShell(html,locale) {
  const x=localized(locale);
  if(!html.includes(`<link rel="canonical" href="https://cookandcollect.eu/${locale}/guides/${FILENAME}">`)||!html.includes(`<html lang="${locale}"`))
    throw Error("Unexpected production guide");
  const marker=(key)=>`<template data-cc-cro-mount="${key}"></template>`;
  let out=once(html,/<p class="guide-shop-links" data-dating-quick-links>[\s\S]*?<\/p>/,()=>shopCTA(locale));
  out=once(out,/<p class="guide-intro">/,m=>marker("lead")+"\n      "+m);
  for (const [step,key] of [[2,"shape"],[6,"lid"]]) {
    out=once(out,new RegExp(`<section class="guide-section" id="dating-step-${step}"`),m=>marker(key)+"\n      "+m);
  }
  out=once(out,/<p class="guide-cta"><a href="\.\.\/(?:curatedselection|curated-selection\.html)">[^<]*<\/a><\/p>/,()=>`<p class="guide-cta"><a href="${shop(locale)}">${x.store}</a></p>`);
  out=once(out,/<section class="guide-section guide-shop" aria-labelledby="guide-shop-heading">[\s\S]*?<\/section>/,existing=>{
    const heading=existing.match(/<h2 id="guide-shop-heading">[^<]*<\/h2>/)?.[0];
    if(!heading)throw Error("Guide shop heading missing");
    return `<section class="guide-section guide-shop" aria-labelledby="guide-shop-heading">${heading}<p class="guide-shop-empty guide-shop-links"><a href="${shop(locale)}">${x.store}</a></p></section>`;
  });
  out=once(out,/<main>/,()=>`<main class="cc-cro-main" data-cc-cro-pilot="${locale}">`);
  out=once(out,/<\/article>\s*<\/main>/,()=>`</article>\n${marker("mobile")}\n${marker("desktop")}\n</main>`);
  return once(out,/<\/head>/,()=>'<link rel="stylesheet" href="/css/internal-ads.css"><script defer src="/js/cc-cro-dating-pilot.js"></script>\n</head>');
}
function compactCatalogue(manifest){
  const now=Date.now();
  const regular=eligibleProducts(manifest,publishedStockSnapshot(manifest,now),{locale:"en",now});
  const byId=new Map((Array.isArray(manifest?.items)?manifest.items:[]).map(x=>[x?.id,x]));
  return {version:1,items:regular.map(p=>{
    const raw=byId.get(p.id);
    const reviewed=Object.hasOwn(shapeEvidence,p.id)?shapeEvidence[p.id]:null;
    const shape=reviewed && typeof raw.description==="string" && raw.description.includes(reviewed.evidence)
      ? reviewed.shape : null;
    // Never ship listing descriptions, sold or curated rows in this small projection.
    return {id:p.id,title:raw.title,
      ...(raw.language==="fr"?{language:"fr"}:{}),
      ...(typeof raw.fr?.title==="string"?{fr:{title:raw.fr.title}}:{}),
      ...(p.maker?{catalogBrand:p.maker}:{}),...(p.model?{catalogModel:p.model}:{}),
      ...(shape?{catalogShape:shape}:{}),category:p.category,price:p.price,cover:raw.cover,images:[raw.cover],sold:false,directSale:true};
  }),selection:[]};
}
function writeAssets(root){
  const read=file=>fs.readFileSync(path.join(root,file),"utf8");
  let manifest=null;
  try {manifest=JSON.parse(read("manifest.json"));} catch {} // No analogue of previous cached data.
  fs.writeFileSync(path.join(root,"internal-ads-catalogue.json"),JSON.stringify(compactCatalogue(manifest)));
  const wrap=(file,req)=>`((module,require)=>{\n${read(file)}\nreturn module.exports;})({exports:{}},${req});\n`;
  const bundle='(()=>{"use strict";\n'+
    'const commerce='+wrap("scripts/commerce/internal-ads.cjs",'undefined')+
    'const views='+wrap("scripts/commerce/internal-ads-view.cjs",'name=>{if(name==="./internal-ads.cjs")return commerce;throw Error("Unknown module");}')+
    read("scripts/commerce/internal-ads-browser-pilot.js")+'\n'+read("js/internal-ads.js")+'\n})();\n';
  fs.writeFileSync(path.join(root,"js/cc-cro-dating-pilot.js"),bundle);
}
function removeAssets(root){
  for(const name of ["internal-ads-catalogue.json","js/cc-cro-dating-pilot.js"])
    fs.rmSync(path.join(root,name),{force:true});
}
module.exports={releaseShell,compactCatalogue,writeAssets,removeAssets,FILENAME};
