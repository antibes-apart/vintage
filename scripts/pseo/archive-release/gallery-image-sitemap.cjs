'use strict';
const fs=require('node:fs'),path=require('node:path');
const domain='https://cookandcollect.eu',sha=f=>require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const gallery=/<figure\b[^>]*data-archive-gallery-only="([a-z0-9-]+)"[^>]*data-archive-owner="([a-z0-9-]+)"[^>]*>[\s\S]*?<\/figure>/g;
const blocks=/<url>[\s\S]*?<\/url>/g, locate=x=>x.match(/<loc>([^<]+)<\/loc>/)?.[1];
function enrich(root,xml,pins){
 const entries=xml.match(blocks)||[], counts=new Map(), seen=new Map(), add=new Map();
 for(const x of entries)counts.set(locate(x),(counts.get(locate(x))||0)+1);
 for(const x of entries){
  const u=locate(x),route=u?.slice(domain.length);
  if(!u?.startsWith(domain)||counts.get(u)!==1||!/^\/(en|fr)\/archive\/(?:[a-z0-9-]+\.html)?$/.test(route))continue;
  const file=path.join(root,route.slice(1)+(route.endsWith('/')?'index.html':''));
  if(!fs.existsSync(file))continue;
  const html=fs.readFileSync(file,'utf8');
  if(!html.includes('rel="canonical" href="'+u+'"')||/<meta\b[^>]*name="robots"[^>]*noindex/i.test(html))continue;
  for(const [figure,s,owner] of html.matchAll(gallery)){
   const pin=pins[s];
   if(pin?.gallery_owner!==owner)continue;
   const a=pin.assets?.find(a=>a.path==='/img/archive-specimens/'+s+'/view-1.webp');
   const srcset=figure.match(/<img\b[^>]*\bsrcset="([^"]+)"/i)?.[1];
   if(!a||!srcset?.split(',').some(v=>v.trim().split(/\s+/)[0]===domain+a.path))continue;
   const key=domain+a.path;
   if(!seen.has(key))seen.set(key,[]);
   seen.get(key).push({u,route,pin,s,a});
  }
 }
 for(const [img,rows] of seen){
  if(rows.length!==2)continue;
  const [a,b]=rows;
  if(a.route.slice(1,3)===b.route.slice(1,3)||a.route.slice(3)!==b.route.slice(3))continue;
  const f=path.join(root,a.a.path.slice(1)),r=path.join(root,'archive',a.s,'info.json');
  if(!fs.existsSync(f)||sha(f)!==a.a.sha256||!fs.existsSync(r)||sha(r)!==a.pin.record_sha256)continue;
  for(const row of rows){if(!add.has(row.u))add.set(row.u,[]);add.get(row.u).push(img);}
 }
 return xml.replace(blocks,x=>{
  const used=new Set([...x.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map(m=>m[1]));
  const images=(add.get(locate(x))||[]).filter(i=>!used.has(i)).sort();
  return images.length?x.replace(/\s*<\/url>$/,images.map(i=>'\n    <image:image><image:loc>'+i+'</image:loc></image:image>').join('')+'\n  </url>'):x;
 });
}
function verifyForStage(root,xml,pins){
 if(!/<image:loc>[^<]*\/gallery-/.test(xml))return;
 const stripped=xml.replace(/\n    <image:image><image:loc>https:\/\/cookandcollect\.eu\/img\/archive-specimens\/gallery-[a-z0-9-]+\/[^<]+<\/image:loc><\/image:image>/g,'');
 if(/<image:loc>[^<]*\/gallery-/.test(stripped)||enrich(root,stripped,pins)!==xml)
  throw Error('Gallery image annotations require exact staged bilingual owners and released image bytes');
}
if(require.main===module){
 const root=path.resolve(__dirname,'../../..'), file=path.join(root,'sitemap-archive.xml');
 if(fs.existsSync(file)){
  const xml=fs.readFileSync(file,'utf8'),pins=JSON.parse(fs.readFileSync(path.join(root,'archive/public-photo-release.json'),'utf8')).objects;
  const out=enrich(root,xml,pins);if(out!==xml)fs.writeFileSync(file,out);
 }
}
module.exports={enrich,verifyForStage};
