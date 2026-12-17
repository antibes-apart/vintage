'use strict';
const fs=require('node:fs'),path=require('node:path');
const origin='https://cookandcollect.eu';
const archivePath=/^\/(?:en|fr)\/archive(?:\/|$)/;
const supportedId=/^[A-Za-z0-9_.:-]+$/;
const tagBodies=/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi;
const links=/<a\b[^>]*?\shref\s*=\s*(["'])(.*?)\1/gi;
const ids=/<[A-Za-z][^>]*?\sid\s*=\s*(["'])(.*?)\1/gi;

function validateArchiveAnchors(root,staged,{read=file=>fs.readFileSync(file,'utf8')}={}){
 // Both scans use the final production allowlist; a functioning preview-only
 // target must not qualify as a release destination.
 const html=new Map(), anchors=new Map();
 function markup(relative){
  if(!html.has(relative))html.set(relative,read(path.join(root,relative)).replace(tagBodies,''));
  return html.get(relative);
 }
 function countIds(relative){
  if(!anchors.has(relative)){
   const index=new Map();
   for(const [,,id] of markup(relative).matchAll(ids))index.set(id,(index.get(id)??0)+1);
   anchors.set(relative,index);
  }
  return anchors.get(relative);
 }
 let checked=0;
 for(const [route,relative] of staged){
  if(!relative.endsWith('.html'))continue;
  for(const [,,href] of markup(relative).matchAll(links)){
   if(!href.includes('#'))continue;
   let url;
   try{url=new URL(href.replace(/&amp;/g,'&'),origin+route);}catch{continue;}
   if(url.hostname!=='cookandcollect.eu'||!archivePath.test(url.pathname)||!url.hash)continue;
   let fragment;
   try{fragment=decodeURIComponent(url.hash.slice(1));}catch{throw Error('Malformed public archive fragment in '+route);}
   if(!supportedId.test(fragment))throw Error('Unsupported public archive fragment in '+route+': '+fragment);
   const target=url.pathname.replace(/\/archive$/,'/archive/');
   const key=target.endsWith('/')?target+'index.html':target;
   const dest=staged.get(key);
   if(url.origin!==origin||url.username||url.password||!dest||
     (countIds(dest).get(fragment)??0)!==1)
    throw Error('Public archive fragment must resolve exactly once: '+route+' → '+url.pathname+'#'+fragment);
   checked++;
  }
 }
 return checked;
}
module.exports={validateArchiveAnchors};
