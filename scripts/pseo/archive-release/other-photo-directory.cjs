'use strict';
const fs=require('node:fs'),path=require('node:path');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const groups=[
 ['Kettles and pouring vessels','Bouilloires et verseuses',['round-green-kettle-with-raised-metal-tone-handle-9d4a1177b3','white-kettle-with-black-upright-handle-and-separate-lid-86ded97061']],
 ['Covered vessels','Récipients à couvercle',['narrow-rectangular-orange-brown-lidded-vessel-5372b42af1','round-orange-lidded-vessel-with-pale-side-grips-2688c43f88','tall-orange-pot-with-two-loop-handles-and-fitted-lid-8bbaf28f87']],
 ['Table accessories','Accessoires de table',['lever-corkscrew-fluted-bell-open-loop','two-round-red-openwork-trivets-with-scroll-patterns-309f0efe9f']]
];
const link=s=>new RegExp('<li><a href="'+s+'\\.html">[^<]*</a></li>','g');
function bounds(h){
 const start=h.indexOf('<details id="other">'), end=h.indexOf('</summary>',start), stop=h.indexOf('</details>',end);
 return start>=0&&end>start&&stop>end?[end+10,stop]:null;
}
function apply(root,{read,isOwner,esc}){
 const result=new Map(),ls=['en','fr'],dirs=ls.map(l=>'/'+l+'/archive/'),hs=dirs.map(d=>read(d+'index.html'));
 if(hs.some((h,i)=>!h||!isOwner(h,dirs[i])||!bounds(h)||h.includes('id="cc-other-photo-directory"')))return result;
 const pins=JSON.parse(fs.readFileSync(path.join(root,'archive/public-photo-release.json'),'utf8')).objects;
 const options=groups.map(([en,fr,slugs])=>({en,fr,rows:slugs.flatMap(s=>{
  try{
   const p=pins[s],raw=fs.readFileSync(path.join(root,'archive',s,'info.json'));
   if(!p||p.gallery_owner||sha(raw)!==p.record_sha256)return [];
   const r=JSON.parse(raw),ph=r.photos[0],key=ph.small.key;
   const a=p.assets.find(a=>a.path==='/'+key&&a.path==='/img/archive-specimens/'+s+'/view-1-small.webp');
   if(r.slug!==s||r.category!=='Other'||r.brand!=='other'||r.shop_item||!a||sha(fs.readFileSync(path.join(root,key)))!==a.sha256)return [];
   if(hs.some((h,i)=>[...h.slice(...bounds(h)).matchAll(link(s))].length!==1||h.includes('/img/archive-specimens/'+s+'/')||
      !isOwner(read(dirs[i]+s+'.html'),dirs[i]+s+'.html')))return [];
   return [{s,r,ph,key}];
  }catch(e){if(e.code==='ENOENT')return [];throw e;}
 })})).filter(g=>g.rows.length);
 if(!options.length)return result;
 ls.forEach((l,i)=>{
  const h=hs[i],[start,end]=bounds(h);let rest=h.slice(start,end);
  for(const g of options)for(const {s} of g.rows)rest=rest.replace(link(s),'');
  const label=l==='fr'?'Autres photos d’archive par type d’objet':'More archive photos by object type';
  const info=l==='fr'?'Exemplaires photographiés, non disponibles à la vente.':'Photographed archive objects, not for sale.';
  const block=`<details id="cc-other-photo-directory"><summary>${esc(label)}</summary><p>${esc(info)}</p>
  ${options.map(g=>`<h3>${esc(g[l])}</h3><div class="items-grid archive-grid">${g.rows.map(({s,r,ph,key})=>`<a href="${s}.html" class="item-card"><div class="image-wrapper"><img src="/${key}" loading="lazy" decoding="async" width="${ph.small.width}" height="${ph.small.height}" alt="${esc(ph.alt[l])}"></div><div class="card-body"><h4 class="card-title">${esc(r[l].title)}</h4></div></a>`).join('')}</div>`).join('')}</details>`;
  result.set(dirs[i]+'index.html',h.slice(0,start)+block+rest+h.slice(end));
 });
 return result;
}
module.exports={apply};
