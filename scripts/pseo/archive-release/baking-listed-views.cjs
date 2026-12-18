'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const owner='archive-baking-serving-dishes',section='cc-baking-listed-reference-views';
const pairs=[
 {ref:'25',views:[
  ['baking-dish-listed-ref-25-64df806c39','fe6803821fd1a44c826f73e8c88fb5ca9ee73b49d567c1f773791b6f342d81cd','c1c3258153da00d783ed949970d638686ede708e124500349d2ffc42e28fb989','Underside with an ochre-coloured centre; 25 is visible','Dessous à centre ocre : le 25 est lisible'],
  ['baking-dish-listed-ref-25-8e89543302','86a5cda1d81ed8fc94c212c405e41c0672a641328c12c186958952f4866cb22c','fb5249de40f2055635d93ba9b767c6a81d3488f4ade1d5d0538f130503ed910a','Underside with a dark central area; the reading is less clear in this view','Dessous à zone centrale sombre : la lecture est moins nette sur cette vue']
 ]},
 {ref:'29',views:[
  ['baking-dish-listed-ref-29-e2d82102fa','62d6a125e50a62890e03b7332776013f28beb1d24b46d38b942763eecbe1ef40','74fa3f42edecb3d08b087f7e77162a138bc49c539ff3e164a458067a77ce8af0','Pale interior, dark rim and pale handles','Intérieur clair, bord sombre et anses claires'],
  ['baking-dish-listed-ref-29-e825a23d1c','72ce56c62b540263f641b9c2d3d9b992fdc7635fae846af67b75eefa480154a6','8ab557cc9777a114e620141f195732b18c5c6bb5336d864c66285eee19d85622','Pale interior, dark rim and yellow handles in the photograph','Intérieur clair, bord sombre et anses jaunes sur la photo']
 ]}
];
const sha=x=>createHash('sha256').update(x).digest('hex');
function select({records,pins,themes,sourceDir,outRoot,read=fs.readFileSync}){
 const dest=themes.find(t=>t.id===owner&&t.landing?.route==='reference-'+owner+'.html');
 const bySlug=new Map(records.map(r=>[r.slug,r])),members=new Set(dest?.memberSlugs??[]);
 if(!dest)return [];
 const accepted=pairs.map(group=>{
  const views=[];
  for(const [slug,recordHash,assetHash,en,fr] of group.views){
   const r=bySlug.get(slug),pin=Object.hasOwn(pins,slug)?pins[slug]:null,photo=r?.photos?.[0]?.small;
   const key='img/archive-specimens/'+slug+'/view-1-small.webp';
   if(!r||r.shop_item||r.category!=='Baking & Serving Dishes'||!members.has(slug)||pin?.gallery_owner||
    pin?.record_sha256!==recordHash||photo?.key!==key||!pin.assets.some(x=>x.path==='/'+key&&x.sha256===assetHash))return null;
   if(!r.en.title.endsWith('listed ref. '+group.ref)||!r.fr.title.endsWith('réf. indiquée '+group.ref))return null;
   try{if(sha(read(path.join(sourceDir,slug,'info.json')))!==recordHash||sha(read(path.join(outRoot,key)))!==assetHash)return null;}
   catch{return null;}
   views.push({slug,photo,en,fr});
  }
  return {...group,views};
 }).filter(Boolean);
 return accepted.length===pairs.length?accepted:[];
}
// The labels refine duplicate search titles; they do not establish an official colour or a size.
const snippets = {
  'baking-dish-listed-ref-25-64df806c39': {en:'ochre centre underneath',fr:'dessous à centre ocre'},
  'baking-dish-listed-ref-25-8e89543302': {en:'dark centre underneath',fr:'dessous à centre sombre'},
  'baking-dish-listed-ref-29-e2d82102fa': {en:'pale handles in the photo',fr:'anses claires sur la photo'},
  'baking-dish-listed-ref-29-e825a23d1c': {en:'yellow handles in the photo',fr:'anses jaunes sur la photo'},
};
function snippetLabels(groups, records) {
 const result=new Map(), bySlug=new Map(records.map(row=>[row.slug,row]));
 for (const {views} of groups) {
  if(views.length!==2)continue;
  const partners=views.map(v=>bySlug.get(v.slug));
  const localized=partners.map((row,i)=>{
   const label=snippets[views[i].slug];
   if(!row||!label)return null;
   return Object.fromEntries(['en','fr'].flatMap(lang=>{
    const base=row[lang];
    if(!base?.title||!base.meta_description)return [];
    const peers=records.filter(other=>other[lang]?.title===base.title);
    if(peers.length!==2||!partners.every(peer=>peers.includes(peer)))return [];
    const title=base.title+' · '+label[lang];
    const meta_description=base.meta_description+' '+views[i][lang]+'.';
    if(title.length>110||meta_description.length>160||records.some(other=>other[lang]?.title===title))return [];
    return [[lang,{title,meta_description}]];
   }));
  });
  if(localized.some(x=>!x?.en||!x.fr)||['en','fr'].some(lang=>localized[0][lang].title===localized[1][lang].title))continue;
  localized.forEach((value,i)=>result.set(views[i].slug,value));
 }
 return result;
}
function render(id,groups,lang,esc){
 if(id!==owner||!groups.length)return '';
 const fr=lang==='fr';
 const title=fr?'Références 25 et 29 : quelle face le vendeur montre-t-il ?':'Listed references 25 and 29: which side does the seller show?';
 const intro=fr?'Les références de la fiche ne sont pas des dimensions. Les dessous photographiés permettent d’examiner un marquage, tandis que les vues intérieures montrent les contours et les anses. Il faut les deux angles pour comparer des annonces en toute connaissance de cause.':'A reference in a listing is not a measurement. The underside helps you inspect a mark; an interior view shows the outline and handles. Ask for both angles before comparing listings.';
 return '<section class="archive-section cc-compare" id="'+section+'" aria-labelledby="'+section+'-title"><h2 id="'+section+'-title">'+title+'</h2><p>'+intro+'</p>'+
 groups.map(g=>'<h3>'+(fr?'Référence indiquée ':'Listed reference ')+g.ref+'</h3><div class="cc-cards">'+g.views.map(v=>'<figure><img src="/'+esc(v.photo.key)+'" width="'+v.photo.width+'" height="'+v.photo.height+'" loading="lazy" decoding="async" alt="'+esc(v[lang])+'"><figcaption><a href="'+esc(v.slug)+'.html">'+esc(v[lang])+'</a></figcaption></figure>').join('')+'</div>').join('')+
 '<p>'+(fr?'Pour vérifier si un plat rentre dans votre four, demandez la longueur et la largeur hors tout, anses comprises. Les quatre plats illustrés restent des références d’archive.':'To check whether a dish will fit your oven, ask for its length and width including handles. The four pictured dishes are archive references, not stock.')+'</p></section>';
}
function link(groups,slug,lang){
 if(!groups.some(g=>g.views.some(v=>v.slug===slug)))return '';
 return '<p class="archive-guide-link"><a href="reference-'+owner+'.html#'+section+'">'+(lang==='fr'?'Comparer vues du dessous et vues intérieures':'Compare underside and interior archive views')+'</a></p>';
}
module.exports={pairs,select,snippetLabels,render,link,section};
