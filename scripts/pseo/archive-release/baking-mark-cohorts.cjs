'use strict';

const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const reviewed=require('./baking-mark-cohorts.json');
const owner='archive-baking-serving-dishes';
const route='reference-archive-baking-serving-dishes.html';
const anchor='cc-baking-mark-32';
const digest=filename=>createHash('sha256').update(readFileSync(filename)).digest('hex');
const copy={
 en:{heading:'Le Creuset baking dish marked 32: look past the number',
  intro:'On the tan and red oval dishes, the underside visibly reads 32, Made in France and Le Creuset. An orange archive example also shows 32, but the lettering below it is not clear enough in this photo to use for attribution. The number alone does not identify the maker.',
  action:'Ask for one straight-on photo of the whole base and a close-up of every inscription in side light. To check fit or compare usable size, ask for the inside length and width at the rim and the overall length including the grips. These photos do not establish that 32 means 32 cm, nor that the dishes are the same model or age.',
  labels:['Tan oval base: 32, Made in France, Le Creuset','Red oval base: the same three inscriptions','Orange base: 32 is legible; attribution is not established by this view'],
  archive:'View archive record',back:'Compare photographed marks on three baking dishes'},
 fr:{heading:'Plat à four Le Creuset marqué 32 : que vérifier en plus du numéro ?',
  intro:'Sous les plats ovales beige et rouge, on lit 32, Made in France et Le Creuset. Un troisième exemplaire, orange, porte lui aussi le numéro 32, mais les inscriptions en dessous ne sont pas assez lisibles sur cette photo pour attribuer le plat. Le numéro seul ne permet pas d’identifier le fabricant.',
  action:'Demandez une vue de face de tout le dessous, puis un gros plan de chaque inscription en lumière rasante. Pour comparer la taille utile ou vérifier si le plat rentre dans votre four, demandez la longueur et la largeur intérieures au niveau du rebord, ainsi que la longueur hors tout, prises comprises. Ces photos ne prouvent ni que 32 signifie 32 cm, ni que les plats sont du même modèle ou de la même époque.',
  labels:['Fond ovale beige : 32, Made in France, Le Creuset','Fond ovale rouge : les trois mêmes inscriptions','Fond orange : 32 est lisible ; cette vue ne suffit pas pour attribuer le plat'],
  archive:'Voir la fiche d’archive',back:'Comparer les marquages photographiés sur trois plats à four'}
};
function select({sourceDir,outRoot,themes,records,pins,linked}){
 const theme=themes.find(t=>t.id===owner&&t.landing?.route===route);
 if(!theme)return [];
 try{
  return reviewed.map(({slug,record,sha})=>{
   const item=records.find(r=>r.slug===slug),pin=pins[slug];
   const photo=item?.photos[0]?.small,key='img/archive-specimens/'+slug+'/view-1-small.webp';
   if(!item||item.shop_item||linked.has(slug)||!theme.objects.some(r=>r.slug===slug)||
    !pin||pin.gallery_owner||pin.record_sha256!==record||photo?.key!==key||
    !pin.assets.some(a=>a.path==='/'+key&&a.sha256===sha)||digest(join(sourceDir,slug,'info.json'))!==record||
    digest(join(outRoot,key))!==sha)return null;
   return {slug,photo};
  }).reduce((rows,item)=>rows&&item?[...rows,item]:null,[])||[];
 }catch(e){if(e.code==='ENOENT')return [];throw e;}
}
function render(key,rows,locale,escape){
 if(key!==owner||rows.length!==reviewed.length||!Object.hasOwn(copy,locale))return '';
 const c=copy[locale];
 return `<section class="archive-section" id="${anchor}" aria-labelledby="${anchor}-title"><h2 id="${anchor}-title">${escape(c.heading)}</h2><p>${escape(c.intro)}</p>
 <div class="items-grid archive-grid">${rows.map(({slug,photo},i)=>`<figure class="item-card"><div class="image-wrapper"><img src="/${escape(photo.key)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async" alt="${escape(c.labels[i])}"></div><figcaption class="card-body"><strong>${escape(c.labels[i])}</strong> <a href="${escape(slug)}.html">${escape(c.archive)}</a></figcaption></figure>`).join('')}</div>
 <p>${escape(c.action)}</p></section>`;
}
function link(rows,slug,locale,escape){
 return Object.hasOwn(copy,locale)&&rows.some(r=>r.slug===slug)?`<p class="archive-guide-link"><a href="${route}#${anchor}">${escape(copy[locale].back)}</a></p>`:'';
}
module.exports={select,render,link,owner,route,anchor};
