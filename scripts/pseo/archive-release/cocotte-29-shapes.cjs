'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const guide='guides/european-enamelled-cast-iron-makers.html',anchor='cc-cocotte-29-shapes';
const begin='<!--number-29-shapes-->',end='<!--/number-29-shapes-->';
const samples=[
 {id:'vintage-le-creuset-la-mama-dish-by-enzo-mari-size-',photos:[
  {file:'10.jpg',sha:'c874bf01ff9aa44e1cfdda3700cc29e5552ce0008b30b1b2669face4bd04de9a'},
  {file:'9.jpg',sha:'a1969dd4295764a9cdd3d4283104ed877184f692374aa68d6cf5ecd88c7200af'}]},
 {id:'vintage-enzo-mari-cast-iron-dutch-oven-size-29-gre',photos:[
  {file:'cover.jpg',sha:'f7f67c59be7a63cb303799e45af343900fdf285360651c719bc0b844452516cd'},
  {file:'16.jpg',sha:'b869a151c4f07cea7655136aa57a7cc8bbff8e685c4cf8687e41c86cc53cc117'}]}
];
// Keep the exact photographic evidence, not commercial attribution or current
// asking price, as the authority for these component observations.
const source=(id,file)=>'items/'+id+'/'+file;
function evidence(root,manifest,reader=f=>fs.readFileSync(f)){
 if(!Array.isArray(manifest?.items)||!Array.isArray(manifest.selection))return false;
 try{return samples.every(s=>{
  const rows=manifest.items.filter(x=>x.id===s.id);
  if(rows.length!==1||manifest.selection.some(x=>x.id===s.id)||rows[0].curated)return false;
  return s.photos.every(p=>rows[0].images?.includes(source(s.id,p.file))&&
   createHash('sha256').update(reader(path.join(root,source(s.id,p.file)))).digest('hex')===p.sha);
 });}catch{return false;}
}
const c={
 en:{heading:'Le Creuset 29: the same number on different forms',
  intro:'The number 29 appears on the bases of two distinct photographed pieces. One is a shallow yellow oval dish with open top in the photographs; the other is a grey covered oval casserole.',
  captions:['Yellow oval dish, open with projecting side handles','LE CREUSET · 29 · MADE IN FRANCE on the yellow dish base','Grey covered oval casserole with central knob','29 in the worn circular mark on the grey casserole base; surrounding lettering is less legible'],
  caveat:'The literal 29 does not make these the same exact model, prove that a lid from one fits the other, establish a measured diameter or date either piece. Compare the opening shape and the ledge where the lid rests; request both measurements and a photograph of the complete underside of the lid.',
  context:'Photographed catalogue examples, used here for identification. The listing pages show each item’s current reference or purchase status.',
  sold:'Sold example, reference only.',items:['Yellow dish: see the exact photographs','Grey casserole: see the exact photographs'],
  link:'Compare the number 29 on two different photographed Le Creuset forms'},
 fr:{heading:'Le Creuset 29 : un même nombre sur des formes différentes',
  intro:'Le nombre 29 apparaît sous deux pièces distinctes photographiées. L’une est un plat ovale jaune peu profond, présenté ouvert ; l’autre est une cocotte ovale grise photographiée avec son couvercle.',
  captions:['Plat jaune ovale ouvert à anses saillantes','LE CREUSET · 29 · MADE IN FRANCE sous le plat jaune','Cocotte ovale grise munie de son couvercle à bouton central','29 dans le marquage circulaire usé sous la cocotte grise ; le lettrage périphérique est moins lisible'],
  caveat:'Le nombre 29 ne suffit pas à identifier un même modèle exact, à confirmer la compatibilité des couvercles, à établir un diamètre mesuré ou à dater les pièces. Comparez la forme de l’ouverture et la portée du couvercle ; demandez leurs dimensions ainsi qu’une photo de tout le dessous du couvercle.',
  context:'Exemples photographiés du catalogue, utilisés ici pour l’identification. Les fiches indiquent le statut actuel de chaque pièce.',
  sold:'Exemplaire vendu, conservé pour référence.',items:['Plat jaune : voir les photos de cette pièce','Cocotte grise : voir les photos de cette pièce'],
  link:'Comparer le nombre 29 sur deux formes Le Creuset photographiées'}
};
function render(lang,manifest,esc){
 const t=c[lang];const figs=samples.map((s,i)=>s.photos.map((p,j)=>{
  const photo='../../'+source(s.id,p.file),caption=t.captions[i*2+j];
  return '<figure><a href="'+esc(photo)+'"><img src="'+esc(photo)+'" width="1200" height="1600" loading="lazy" style="width:100%;height:auto" alt="'+esc(caption)+'"></a><figcaption>'+esc(caption)+'</figcaption></figure>';
 }).join('')).join('');
 const links=samples.map((s,i)=>{
  const sold=manifest.items.find(x=>x.id===s.id)?.sold===true;
  return '<li><a href="../collection/'+esc(s.id)+'.html">'+esc(t.items[i])+'</a>'+ (sold?' <span>'+esc(t.sold)+'</span>':'')+'</li>';
 }).join('');
 return '<section id="'+anchor+'"><h3>'+esc(t.heading)+'</h3><p>'+esc(t.intro)+'</p><div class="guide-archive-grid">'+figs+'</div><p>'+esc(t.caveat)+'</p><p>'+esc(t.context)+'</p><ul>'+links+'</ul></section>';
}
const targets=[
 {route:guide,mount:'<!--/number-locations-->',kind:'guide'},
 {route:'guides/le-creuset-dating-guide.html',mount:/<h2 id="dating-step-3-heading">[^<]+<\/h2>/,kind:'link'},
 ...samples.map(x=>({route:'collection/'+x.id+'.html',mount:/<p class="item-description">[\s\S]*?<\/p>/,kind:'link'}))
];
function update(outRoot,manifest,esc){
 const pages=[];
 for(const lang of ['en','fr'])for(const t of targets){
  const file=path.join(outRoot,lang,t.route);
  if(!fs.existsSync(file))continue;
  const original=fs.readFileSync(file,'utf8');
  const html=original.replace(/\n?<!--number-29-shapes-->[\s\S]*?<!--\/number-29-shapes-->/g,'');
  const canonical=html.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/'+t.route+'"');
  pages.push({...t,lang,file,original,html,canonical});
 }
 const ready=pages.length===targets.length*2&&evidence(outRoot,manifest)&&pages.every(p=>p.canonical&&p.html.split(p.mount).length===2);
 for(const p of pages){
  let next=p.html;
  if(ready){
   const block=p.kind==='guide'?render(p.lang,manifest,esc):
    '<p class="collection-related-links"><a href="../'+guide+'#'+anchor+'">'+esc(c[p.lang].link)+'</a></p>';
   next=next.replace(p.mount,m=>m+'\n'+begin+block+end);
  }
  if(next!==p.original)fs.writeFileSync(p.file,next);
 }
 return ready;
}
module.exports={samples,evidence,render,update,guide,anchor};
