'use strict';

const fs=require('node:fs'),path=require('node:path');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const rows=[
 {slug:'cousances-vintage-oval-matte-black-cast-iron-cocotte-b6cc32',index:4,record:'7a64ad6609049553ae315b92651af7a4a16ae98050e68ef0c8211e49a2689f4a',photo:'d89ee092da1a558be048f88d12308aecd6e4460461ff94c2d64dcaf9fdf9edb4',en:'Cousances lid underside',fr:'Dessous du couvercle Cousances'},
 {slug:'french-cast-iron-round-cocotte-in-green-marked-24-and-france-b5986b',index:5,record:'fd68e8ec32bcff547a178a78bf04def725735e2910e85bef5bf093cd9242b5ea',photo:'9f688b0933f95be2fd456ea10a9c92473f20b374f1c1711bdb1f8233b6ee0be2',en:'Green cocotte lid underside',fr:'Dessous du couvercle de la cocotte verte'}
];
const copy={
 en:{title:'Buying a replacement knob? Check the fastener first',lead:'The two lid undersides show a central screw. A photo gives you the location and visible shape of the fastener, not its thread or whether another knob will fit.',
 ask:'Before buying, ask for a close-up of both sides around the fastening point. If the seller already has the measurements, request the diameter of the lid opening, the lid thickness at that point, and the original screw’s diameter, thread pitch and usable length. If the original is missing, ask for the replacement maker’s documented fit rather than guessing from the lid number.',
 record:'View archive record',note:'Archive examples, not for sale. No fit or suitability is verified.'},
 fr:{title:'Acheter un bouton de remplacement : vérifier d’abord la fixation',lead:'Les deux dessous de couvercle montrent une vis centrale. La photo situe la fixation et montre sa forme apparente, mais ne révèle ni son filetage ni la compatibilité avec un autre bouton.',
 ask:'Avant d’acheter, demandez un gros plan des deux faces autour de la fixation. Si le vendeur dispose déjà des mesures, demandez le diamètre du trou, l’épaisseur du couvercle à cet endroit ainsi que le diamètre, le pas et la longueur utile de la vis d’origine. Si elle manque, demandez quelles références le fabricant du bouton indique comme compatibles, plutôt que de vous fier au numéro du couvercle.',
 record:'Voir la fiche d’archive',note:'Exemples d’archive, non disponibles à la vente. La compatibilité et l’aptitude à l’usage ne sont pas vérifiées.'}
};
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function select(root){
 try{
  return rows.map(p=>{
   const raw=fs.readFileSync(path.join(root,'archive',p.slug,'info.json'));
   if(sha(raw)!==p.record)throw Error('changed knob archive record');
   const r=JSON.parse(raw),ph=r.photos[p.index-1],s=ph?.small;
   if(r.slug!==p.slug||r.category!=='Cocottes'||r.shop_item||
      s?.key!==`archive/${p.slug}/${p.index}-${p.photo.slice(0,8)}-800.jpg`||!/screw/i.test(ph.alt.en)||
      ![s.width,s.height].every(n=>Number.isInteger(n)&&n>0))throw Error('knob view not verified');
   return {p,ph,s};
  });
 }catch(e){if(e.code==='ENOENT'||e.message==='changed knob archive record'||e.message==='knob view not verified')return [];throw e;}
}
function render(root,l){
 const c=Object.hasOwn(copy,l)&&copy[l], views=select(root);
 if(!c||views.length!==2)return '';
 return `<section class="guide-section" id="cc-cocotte-knob-check" aria-labelledby="cc-cocotte-knob-title">
 <h2 id="cc-cocotte-knob-title">${esc(c.title)}</h2><p>${esc(c.lead)}</p>
 <div class="guide-figure-pair">${views.map(({p,ph,s})=>`<figure class="guide-figure guide-figure-full">
 <img src="https://images.cookandcollect.eu/${s.key}" loading="lazy" decoding="async" width="${s.width}" height="${s.height}" alt="${esc(ph.alt[l])}">
 <figcaption>${esc(p[l])} · <a href="../archive/${p.slug}.html">${esc(c.record)}</a></figcaption></figure>`).join('')}</div>
 <p>${esc(c.ask)}</p><p class="guide-note">${esc(c.note)}</p></section>`;
}
module.exports={select,render,rows};
