'use strict';

const fs=require('node:fs'),path=require('node:path');
const sha=require('node:crypto').createHash;
const slug='lever-corkscrew-fluted-bell-open-loop';
const recordSha='19504df24ce45cd9ea1b7a0f147cf71a49468788d175e0c75d36ee2984391028';
const reviewed=[
 [1,'d507579014adeab7b1101ad7722a0eb67a349ea046bc30777579c6f89da25373'],
 [3,'5ebf761b7256780a073c5bdf55ab06e18ad575b2a99026fe02347c028ffff54c'],
 [4,'689ae3db6cdd882a0f7989ee28d32910b97cc28e8f1a92ce578260057056854d']
];
const t={
 en:{title:'What to check in photos of a vintage lever corkscrew',
 lead:'Start with the same object from the front, below and from the side. Each view reveals a different part. The photos cannot tell you whether it works.',
 labels:['Front: both arms and the grip','Below: the visible corkscrew helix','Side: the shaft and mechanism'],
 text:['Look for both arms around the bell and the grip at the top. This view cannot show the underside of the bell.','The underside photo shows the helix emerging from the bell. Ask for a sharp view of its tip if it is obscured.','A side photo can show the shaft in profile. To verify movement, ask the seller for a short demonstration; do not infer it from one still view.'],
 link:'See all photos of the archived specimen (not for sale)'},
 fr:{title:'Tire-bouchon ancien à leviers : que vérifier sur les photos ?',
 lead:'Demandez trois vues de la même pièce : de face, du dessous et de profil. Chaque angle montre des éléments différents, mais les photos ne prouvent pas que le tire-bouchon fonctionne.',
 labels:['De face : les deux bras et la prise','Du dessous : la mèche visible','De profil : la tige et le mécanisme'],
 text:['Repérez les deux bras de part et d’autre de la cloche et la prise au-dessus. Cette vue ne montre pas le dessous de la cloche.','La vue du dessous montre la mèche qui sort de la cloche. Si sa pointe est masquée, demandez un gros plan net.','Une vue de profil montre la tige. Pour vérifier le mouvement, demandez une courte démonstration au vendeur : une photo fixe ne suffit pas.'],
 link:'Voir toutes les photos de l’exemplaire d’archive (non disponible à la vente)'}
};
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const digest=b=>sha('sha256').update(b).digest('hex');
function select(root){
 try{
  const read=f=>fs.readFileSync(path.join(root,f));
  const pin=JSON.parse(read('archive/public-photo-release.json')).objects[slug];
  if(!pin||pin.gallery_owner||pin.record_sha256!==recordSha)return [];
  const raw=read('archive/'+slug+'/info.json');if(digest(raw)!==recordSha)return [];
  const obj=JSON.parse(raw);if(obj.shop_item||obj.slug!==slug)return [];
  const views=reviewed.map(([index,hash])=>{
   const photo=obj.photos[index-1],asset='img/archive-specimens/'+slug+'/view-'+index+'-small.webp';
   if(photo?.small?.key!==asset||!pin.assets.some(a=>a.path==='/'+asset&&a.sha256===hash)||digest(read(asset))!==hash)return null;
   return {asset,...photo.small,alt:photo.alt};
  });
  return views.some(v=>!v)?[]:views;
 }catch(e){if(e.code==='ENOENT')return [];throw e;}
}
function render(root,locale){
 if(!Object.hasOwn(t,locale))return '';
 const v=select(root);if(v.length!==3)return '';
 const c=t[locale];
 return `<section class="guide-section" id="cc-corkscrew-photo-check" aria-labelledby="cc-corkscrew-photo-title">
 <h2 id="cc-corkscrew-photo-title">${esc(c.title)}</h2><p>${esc(c.lead)}</p>
 <div class="guide-archive-grid">${v.map((p,i)=>`<article class="guide-preview-card guide-archive-card">
 <h3>${esc(c.labels[i])}</h3>
 <figure class="guide-archive-card-media"><img src="/${p.asset}" width="${p.width}" height="${p.height}" alt="${esc(p.alt[locale])}" loading="lazy" decoding="async"></figure>
 <p>${esc(c.text[i])}</p></article>`).join('')}</div>
 <p><a href="../archive/${slug}.html">${esc(c.link)}</a></p></section>`;
}
module.exports={select,render,slug};
