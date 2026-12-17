'use strict';

const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const owner='vintage-grill-plates-and-pans',anchor='cc-grill-top-underside',route='reference-vintage-grill-plates-and-pans.html';
const plate='rectangular-grill-plate-diagonal-ribs',rack='boxed-tabletop-grill-with-a-wire-cooking-rack-a6be75fb29';
const views=[
 {specimen:plate,index:1,role:'plate-top',record:'535148a1241a045c8d5a07b7168b1571a041623a027d9f40f977685c971f0157',sha:'3c0cf10e2e0d6a003f9693e64d1fb4baeb4a6b888c632aa0af0c5abb2aa724ed'},
 {specimen:plate,index:2,role:'plate-underside',record:'535148a1241a045c8d5a07b7168b1571a041623a027d9f40f977685c971f0157',sha:'757e22f5d79a731b54fb1b5edbd9b389c7dab7b0151f9f6247d60c505b173a8a'},
 {specimen:rack,index:1,role:'separate-wire-rack',record:'d9d31d814921907371180682c195aef79a73c958dcea01cc23fae0f4ea2601d6',sha:'c107933435cc092582d33971603dfb27c5d82f9970a290ca70d2c34367e11413'}
];
const copy={
 en:{heading:'Grill plate: cooking ridges or an underside grid?',
   intro:'Ask for the top and the underside of the same plate, with one corner grip visible in both photos. On this rectangular archive example, diagonal ridges are visible on top and a cross-braced pattern underneath. The underside pattern alone is not evidence that the plate can be used upside down.',
   extra:'A wire rack is different: here the openings go through the separate rack above the tray. If a listing shows only one close-up, ask for a wider view before describing the surface. The photos do not establish which heat source is suitable or whether the parts are original to one another.',
   back:'Compare the grill plate’s two faces and a wire rack',
   labels:['Top of the same plate: diagonal ridges','Underside of the same plate: cross-braced grid','Separate example: an open wire rack above a tray'], archive:'Open the archive record'},
 fr:{heading:'Plaque-gril : stries de cuisson ou quadrillage sous la plaque ?',
   intro:'Demandez une vue du dessus et du dessous de la même plaque, avec une prise d’angle visible dans les deux photos. Sur cet exemplaire rectangulaire de l’archive, on voit des stries diagonales sur le dessus et un quadrillage en relief au-dessous. Ce quadrillage ne suffit pas pour dire que la plaque s’utilise retournée.',
   extra:'Une grille métallique est différente : sur cet autre exemplaire, les ouvertures traversent la grille posée au-dessus du bac. Si l’annonce ne montre qu’un gros plan, demandez une vue d’ensemble avant de décrire la surface. Les photos ne permettent pas de confirmer le mode de chauffe ni l’association d’origine des éléments.',
   back:'Comparer les deux faces de la plaque-gril et une grille métallique',
   labels:['Dessus de la même plaque : stries diagonales','Dessous de la même plaque : quadrillage en relief','Autre exemplaire : grille métallique ajourée au-dessus d’un bac'],archive:'Voir la fiche d’archive'}
};
function select({sourceDir,outRoot,themes,records,pins,linked},candidates=views){
 const theme=themes.find(t=>t.id===owner&&t.landing?.route===route);
 if(!theme||candidates.length!==3||candidates.map(x=>x.role).join(',')!=='plate-top,plate-underside,separate-wire-rack'||
    candidates[0].specimen!==candidates[1].specimen||candidates[0].specimen===candidates[2].specimen||
    new Set(candidates.map(x=>x.sha)).size!==3)return [];
 return candidates.every((r,i)=>{
  const indexed=records.find(o=>o.slug===r.specimen),pin=pins[r.specimen];
  if(!indexed||indexed.category!=='Grill Pans'||indexed.shop_item||linked.has(r.specimen)||
     !theme.objects.some(x=>x.slug===r.specimen)||!pin||pin.gallery_owner||pin.record_sha256!==r.record)return false;
  const item=path.join(sourceDir,r.specimen,'info.json'),photo=indexed.photos[r.index-1]?.small;
  const key='img/archive-specimens/'+r.specimen+'/view-'+r.index+'-small.webp';
  if(photo?.key!==key||!pin.assets.some(a=>a.path==='/'+key&&a.sha256===r.sha)||
    !Number.isInteger(photo.width)||!Number.isInteger(photo.height)||photo.width<1||photo.height<1)return false;
  try{return sha(item)===r.record&&sha(path.join(outRoot,key))===r.sha;}catch(e){if(e.code==='ENOENT')return false;throw e;}
 })?candidates.map(r=>({...r,photo:records.find(o=>o.slug===r.specimen).photos[r.index-1].small})):[];
}
function render(key,rows,locale,escape){
 if(key!==owner||!rows.length)return '';
 const c=copy[locale];
 return `<section class="archive-section" id="${anchor}" aria-labelledby="${anchor}-title"><h2 id="${anchor}-title">${escape(c.heading)}</h2><p>${escape(c.intro)}</p>
  <div class="items-grid archive-grid">${rows.map((r,i)=>`<figure class="item-card" data-grill-view="${escape(r.role)}"><div class="image-wrapper"><img src="/${escape(r.photo.key)}" width="${r.photo.width}" height="${r.photo.height}" loading="lazy" decoding="async" alt="${escape(c.labels[i])}"></div><figcaption class="card-body"><strong>${escape(c.labels[i])}</strong> <a href="${escape(r.specimen)}.html">${escape(c.archive)}</a></figcaption></figure>`).join('')}</div>
  <p>${escape(c.extra)}</p></section>`;
}
function link(rows,s,locale,escape){
 return rows.some(r=>r.specimen===s)?`<p class="archive-guide-link"><a href="${route}#${anchor}">${escape(copy[locale].back)}</a></p>`:'';
}
module.exports={select,render,link,route,owner,anchor,views};
