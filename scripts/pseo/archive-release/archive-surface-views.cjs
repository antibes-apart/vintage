'use strict';

const path=require('node:path');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const source=require('./archive-surface-views.json');
const anchor='cc-cocotte-photo-colour-finish';
const ownerId='archive-cocottes';
const owner='reference-archive-cocottes.html';
const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join()===keys.slice().sort().join();
const id=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const bytes=(root,asset)=>createHash('sha256').update(fs.readFileSync(path.join(root,asset.path.slice(1)))).digest('hex')===asset.sha256;
const vocabulary=Object.freeze({
  'pale-green':['Pale green', 'Vert clair'],
  'deep-green':['Deep green', 'Vert foncé'],
  'pale-grey':['Pale grey', 'Gris clair'],
  'black':['Black in this view','Noir sur cette vue'],
  'cream':['Cream', 'Crème'],
  'off-white':['Off-white','Blanc cassé'],
  'amber-brown':['Amber to brown','Ambré à brun'],
  'orange-red':['Orange to red','Orange à rouge'],
  'even-looking':['Relatively even tone','Ton relativement uniforme'],
  'visible-transition':['Visible tone transition','Transition de teinte visible']
});
const colours=['pale-green','deep-green','pale-grey','black','cream','off-white','amber-brown','orange-red'];
const patterns=['even-looking','visible-transition'];
const copy={
  en:{title:'Compare the outside colour and inside finish',desc:'A photograph records an appearance, not an official colour name, enamel formula, age or condition grade. Two photos of the same pot under the same light are more useful than two unrelated listing photos.',
    outside:'Outside of the body',inside:'Inside of the body',see:'Open archive specimen',more:'Open the full photograph',back:'Compare outside and inside photographs',archive:'Archive references only, not for sale.',guide:'Use the pre-purchase photo checklist',guideTip:'Ask for the whole interior from above, a close-up at rim height, a separate base photo, and both handle joins. If a mark might be glare, ask for a second angle in diffuse light. A distant or dark view cannot certify an undamaged or usable surface.'},
  fr:{title:'Comparer la couleur extérieure et l’aspect intérieur',desc:'Une photo montre un aspect, pas un nom officiel de couleur, une composition d’émail, une date ou une note d’état. Deux photos de la même cocotte prises sous la même lumière aident davantage que deux vues d’annonces différentes.',
    outside:'Extérieur de la cuve',inside:'Intérieur de la cuve',see:'Voir la fiche d’archive',more:'Ouvrir la photo en grand',back:'Comparer les photos de l’extérieur et de l’intérieur',archive:'Références d’archive, non proposées à la vente.',guide:'Voir la liste des photos à demander avant l’achat',guideTip:'Demandez une vue de tout l’intérieur prise de dessus, un gros plan à hauteur du rebord, une photo du fond et une vue de chaque jonction d’anse. Si une marque peut être un reflet, demandez un autre angle sous une lumière diffuse. Une vue sombre ou éloignée ne permet pas de confirmer l’état de la surface ni son aptitude à l’usage.'}
};
function pick(inputs,bundle=source){
  if(!shape(bundle,['version','rows'])||bundle.version!==1||!Array.isArray(bundle.rows)||bundle.rows.length>18) throw Error('Invalid observed surface manifest');
  const ids=new Set();
  const owners=inputs.themes.filter(theme=>theme.id===ownerId);
  const rows=[];
  for(const row of bundle.rows){
    if(!shape(row,['specimen','recordSha256','outside','inside'])||!id(row.specimen)||!hash(row.recordSha256)||ids.has(row.specimen))
      throw Error('Invalid or duplicate surface specimen');
    ids.add(row.specimen);
    if(row.outside?.small?.path===row.inside?.small?.path)throw Error('Outer and inner observations require distinct views');
    const chosen={};
    for(const part of ['outside','inside']){
      const proof=row[part];
      if(!shape(proof,['colour','pattern','small','full'])||!colours.includes(proof.colour)||!patterns.includes(proof.pattern)||
           [proof.small,proof.full].some(a=>!shape(a,['path','sha256'])||typeof a.path!=='string'||!hash(a.sha256)))
        throw Error('Not a controlled visual colour, pattern or proof pair');
      const base='/img/archive-specimens/'+row.specimen+'/';
      if(!proof.small.path.startsWith(base)||!/^view-[1-9][0-9]*-small\.webp$/.test(proof.small.path.slice(base.length))||
        proof.full.path!==proof.small.path.replace('-small.webp','.webp')) throw Error('Observed surface photo must stay on the same canonical');
      const [visible]=selectPhotoEvidence({...inputs,owners,specs:[{
        group:'colour',feature:proof.colour,specimen:row.specimen,recordSha256:row.recordSha256,asset:proof.small
      }],features:{colour:colours}});
      const pin=inputs.pins[row.specimen];
      if(!visible||!pin?.assets.some(a=>a.path===proof.full.path&&a.sha256===proof.full.sha256))continue;
      try{if(!bytes(inputs.outRoot,proof.full))continue;}catch(e){if(e.code==='ENOENT')continue;throw e;}
      chosen[part]={...visible,colour:proof.colour,pattern:proof.pattern,full:proof.full.path};
    }
    if(chosen.inside&&chosen.outside)rows.push({specimen:row.specimen,...chosen});
  }
  return rows.length>=2&&new Set(rows.map(r=>r.outside.pattern)).size>=2&&new Set(rows.map(r=>r.inside.colour)).size>=2?rows:[];
}
function render(rows,themeId,locale,escape){
  const c=copy[locale],l=locale==='fr'?1:0,e=escape;
  if(!c||themeId!==ownerId||!rows.length)return '';
  const figure=(photo,part)=>`<figure data-surface-view="${part}"><a href="${e(photo.full)}"><img src="${e(photo.image)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async" alt="${e(photo.alt[locale])}"><span>${e(c.more)}</span></a><figcaption>${e(c[part])}: ${e(vocabulary[photo.colour][l])} · ${e(vocabulary[photo.pattern][l])}</figcaption></figure>`;
  return `<section class="archive-section cc-compare" id="${anchor}" aria-labelledby="${anchor}-title"><h2 id="${anchor}-title">${e(c.title)}</h2><p>${e(c.desc)}</p><p><strong>${e(c.archive)}</strong></p>${rows.map(r=>`<div class="archive-section"><p><a href="${e(r.specimen)}.html">${e(c.see)} : ${e(r.outside.alt[locale])}</a></p><div class="cc-cards">${figure(r.outside,'outside')}${figure(r.inside,'inside')}</div></div>`).join('')}<p>${e(c.guideTip)} <a href="../guides/vintage-cocotte-photo-checklist.html#cc-surface-photo-request">${e(c.guide)}</a></p></section>`;
}
function link(rows,locale,escape,specimen=null){const c=copy[locale];if(!c||!rows.length||(specimen&&!rows.some(r=>r.specimen===specimen)))return '';return `<p><a href="${owner}#${anchor}">${escape(c.back)}</a></p>`;}
module.exports={pick,render,link,anchor,owner};
