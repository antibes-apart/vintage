'use strict';

const fs=require('node:fs'),path=require('node:path');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const rows=[
 {slug:'oval-footed-warmer-with-radially-arranged-ribs-752e710664',basis:'radial ribs',
  en:'Oval top with radial ribs inside the rim',fr:'Dessus ovale à nervures rayonnantes à l’intérieur du rebord'},
 {slug:'rectangular-blue-warmer-with-parallel-open-ribs-08e630087c',basis:'open ribbed top',
  en:'Rectangular top with parallel openings',fr:'Dessus rectangulaire à barres parallèles et ajourées'}
];
const copy={
 en:{heading:'Will the base of your dish sit on the supported area?',text:'Measure the flat part of the dish’s underside that would touch the warmer, not the widest part of the dish or its handles. Ask for the length and width of the supporting top inside the rim, plus a side view that shows any raised edge. Where the top is open, ask for a dimensioned view of the bars or ribs as well. These photographs do not give dimensions or confirm stability.'},
 fr:{heading:'Le fond de votre plat reposera-t-il sur la surface d’appui ?',text:'Mesurez la partie plane du fond qui reposerait sur le chauffe-plat, et non la largeur maximale du plat ou de ses anses. Demandez la longueur et la largeur de la surface d’appui à l’intérieur du rebord, ainsi qu’une vue de profil pour voir si le bord dépasse. Si le dessus est ajouré, demandez aussi une vue cotée des barres ou des nervures. Ces photos ne donnent pas de dimensions et ne confirment pas la stabilité.'}
};
const read=(root,f)=>fs.readFileSync(path.join(root,f));
function select(sourceDir,root){
 try{
  const pins=JSON.parse(read(sourceDir,'public-photo-release.json')).objects;
  return rows.every(({slug,basis})=>{
   const pin=pins[slug],raw=read(sourceDir,slug+'/info.json');
   if(!pin||pin.gallery_owner||sha(raw)!==pin.record_sha256)return false;
   const obj=JSON.parse(raw), photo=obj.photos[0];
   if(obj.slug!==slug||obj.category!=='Tea Light Holders'||obj.shop_item||
      !obj.archive_findings.some(f=>f.en.includes(basis)))return false;
   const key=photo.small.key;
   const asset=pin.assets.find(a=>a.path==='/'+key&&a.path==='/img/archive-specimens/'+slug+'/view-1-small.webp');
   return Boolean(asset)&&sha(read(root,key))===asset.sha256;
  })?rows:[];
 }catch(e){if(e.code==='ENOENT')return [];throw e;}
}
function render(selected,l,esc){
 if(!selected.length)return '';
 const c=copy[l];
 return `<section class="cc-warmer-fit" id="cc-warmer-supported-area" aria-labelledby="cc-warmer-supported-area-title"><h3 id="cc-warmer-supported-area-title">${esc(c.heading)}</h3><p>${esc(c.text)}</p><ul>
 ${selected.map(r=>`<li><a href="${r.slug}.html">${esc(r[l])}</a></li>`).join('')}</ul></section>`;
}
module.exports={select,render,rows};
