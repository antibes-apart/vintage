'use strict';
const fs=require('node:fs'),path=require('node:path');
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const rows=require('./archive-purchase-decisions.json');
const owners={root:'',baking:'reference-archive-baking-serving-dishes.html',grill:'reference-vintage-grill-plates-and-pans.html',cocottes:'reference-archive-cocottes.html'};
const locales=['fr','en'];
const dir=l=>'/'+l+'/archive/';
const count=(html,s)=>html.split(s).length-1;
const marker='cc-purchase-decision';
const plain=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const forSale=/<p class="archive-not-for-sale">[^<]*<\/p>/g;

function apply(root,{read,isOwner,esc,profiles=rows}){
 const result=new Map(),load=q=>result.get(q)??read(q);
 const sourceDir=path.join(root,'archive');
 const pins=JSON.parse(fs.readFileSync(path.join(sourceDir,'public-photo-release.json'),'utf8')).objects;
 const seen=new Set(), byOwner=new Map();
 for(const row of profiles){
  if(!plain.test(row.id)||seen.has(row.id)||!Object.hasOwn(owners,row.owner))throw Error('Duplicate or invalid archive purchase decision '+row.id);
  seen.add(row.id);
  if(!Array.isArray(row.specimens)||row.specimens.length<2||new Set(row.specimens.map(s=>s.slug)).size!==row.specimens.length)continue;
  const target=l=>dir(l)+owners[row.owner], file=l=>target(l)+(row.owner==='root'?'index.html':'');
  if(locales.some(l=>{const h=load(file(l));return !h||!isOwner(h,target(l))||count(h,'</main>')!==1||count(h,'id="'+marker+'-'+row.id+'"');}))continue;
  const checked=[];
  for(const s of row.specimens){
   if(!plain.test(s.slug))break;
   let record;
   try{record=JSON.parse(fs.readFileSync(path.join(sourceDir,s.slug,'info.json'),'utf8'));}
   catch(e){if(e.code==='ENOENT')break;throw e;}
   if(record.slug!==s.slug||record.category!==s.category||locales.some(l=>{const q=dir(l)+s.slug+'.html',h=load(q);return !h||!isOwner(h,q)||[...h.matchAll(forSale)].length!==1;}))break;
   const photo=selectPhotoEvidence({specs:[{group:'decision',feature:'view',specimen:s.slug,recordSha256:s.recordSha256,asset:s.asset}],
    records:[record],owners:[{objects:[record]}],pins,linked:new Map(),sourceDir,outRoot:root,features:{decision:['view']}})[0];
   if(!photo)break;
   checked.push(photo);
  }
  if(checked.length!==row.specimens.length)continue;
  const ownerSet=byOwner.get(row.owner)??[];
  ownerSet.push({row,checked,target,file});byOwner.set(row.owner,ownerSet);
 }
 for(const pack of byOwner.values())for(const l of locales){
  const fr=l==='fr',file=pack[0].file(l), owner=pack[0].target(l);
  const title=fr?'Quoi demander avant d’acheter un exemplaire similaire':'What to ask before buying a similar piece';
  const note=fr?'Les objets photographiés sont des références d’archive, non proposées à la vente.':'The photographed pieces are archive references, not items for sale.';
  const groupId=marker+'-title';
  const cards=pack.map(({row,checked})=>{
   const id=marker+'-'+row.id,c=row.copy[l];
   for(const p of checked){
    const q=dir(l)+p.specimen+'.html';
    result.set(q,load(q).replace(forSale,m=>m+`<p class="archive-guide-link"><a href="${esc(owner+'#'+id)}">${esc(c.title)}</a></p>`));
   }
   return `<details id="${id}"><summary>${esc(c.title)}</summary><p>${esc(c.body)}</p><ul class="archive-findings">${checked.map(p=>`<li><a href="${esc(dir(l)+p.specimen+'.html')}"><img src="${esc(p.image)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async" style="width:92px;height:auto;vertical-align:middle" alt=""> ${esc(p.alt[l])}</a></li>`).join('')}</ul></details>`;
  }).join('\n');
  result.set(file,load(file).replace('</main>',`<section class="archive-section cc-compare" aria-labelledby="${groupId}"><h2 id="${groupId}">${esc(title)}</h2><p>${esc(note)}</p>${cards}</section>\n</main>`));
 }
 return result;
}
module.exports={apply,rows,owners,marker};
