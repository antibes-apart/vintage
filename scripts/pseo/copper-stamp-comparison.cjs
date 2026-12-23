'use strict';

// Existing archive-only specimens: compare the readable parts of two stamps,
// not the manufacturer's identity, material, year or nominal size.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const anchor='cc-copper-stamp-comparison';
const rows=Object.freeze([
  Object.freeze({
    slug:'le-cellier-cuivrelac-marked-26-shallow-pan-gold-tone-handle',
    record:'0ac9662f0e004691e41ec5e25a5ece486f1cc889823432396e63aaf20743029a',
    view:3,
    small:'f1300a42da5558ccaa9d8d09a950828cbbf46df7bedfd27c7683d16359a75d5d',
    full:'46b1815181e7a44e266df46f943e16677888efdec11566bcd01df9b4d34db597'
  }),
  Object.freeze({
    slug:'oval-copper-coloured-lidded-pot-with-partial-stamp',
    record:'4c9c51b74c17f4c5ab8b98082ff940455087dd477c040ab138865ff8c3c0df29',
    view:4,
    small:'9491df5b64766287f5475d96f6b90abfec2c214a8b97a283f41ad63b3ab38bc5',
    full:'f3e2127ebb2a999fbc51f05e9e8e344dbb7871a536de6bbed91b0dcd822a8561'
  })
]);
const copy={
  en:{
    title:'Can a worn copper stamp identify the maker or size?',
    lead:'First locate the mark on the vessel, then record only the letters and digits that the photograph actually shows.',
    headings:['A more legible stamp','A partly legible stamp'],
    details:[
      'The shallow pan has a circular stamp reading LE CELLIER, CUIVRELAC and MODELE DEPOSE beside the handle, with MADE IN FRANCE and 26 next to it. Record 26 literally: the photographs do not establish that it is the measured diameter or a date.',
      'The oval vessel also has a circular exterior stamp beside a side handle. Parts of the upper inscription are unclear; the visible text includes DE CUISINE and MADE IN FRANCE. Do not complete the missing maker name from the country wording or the vessel outline.'
    ],
    ask:'Request a wider photograph locating the mark, a sharp close-up in diffuse angled light, and a second angle if reflection obscures the letters. For size, ask separately for an actual rim-to-rim measurement. Neither stamp proves lining composition, condition or age.',
    scope:'Archive references only, not for sale.',
    full:'Open the full photograph',owner:'Open the archive reference',
    back:'Compare readable and partly readable copper stamps'
  },
  fr:{
    title:'Un poinçon usé sur un cuivre identifie-t-il le fabricant ou la taille ?',
    lead:'Repérez d’abord le marquage sur le récipient, puis notez uniquement les lettres et chiffres réellement visibles sur la photographie.',
    headings:['Un poinçon plus lisible','Un poinçon partiellement lisible'],
    details:[
      'La poêle peu profonde porte près du manche un poinçon circulaire indiquant LE CELLIER, CUIVRELAC et MODELE DEPOSE, avec MADE IN FRANCE et 26 à côté. Relevez 26 tel quel : les photographies n’établissent ni qu’il s’agit du diamètre mesuré, ni d’une date.',
      'Le récipient ovale porte lui aussi un poinçon circulaire extérieur près d’une anse. Une partie de l’inscription supérieure reste illisible ; le texte visible comprend DE CUISINE et MADE IN FRANCE. Ne complétez pas le nom de fabricant manquant à partir de la mention du pays ou de la silhouette du récipient.'
    ],
    ask:'Demandez une vue d’ensemble pour situer le marquage, un gros plan net en lumière diffuse et rasante, puis un second angle si un reflet masque les lettres. Pour la taille, demandez séparément une mesure réelle d’un bord à l’autre. Aucun de ces poinçons ne prouve la composition du revêtement, l’état ou l’époque.',
    scope:'Références d’archive, non proposées à la vente.',
    full:'Ouvrir la photographie en grand',owner:'Voir la fiche d’archive',
    back:'Comparer les poinçons lisibles et partiellement lisibles sur le cuivre'
  }
};
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const sha=b=>createHash('sha256').update(b).digest('hex');
const assets=row=>{
  const dir='img/archive-specimens/'+row.slug+'/view-'+row.view;
  return {small:dir+'-small.webp',full:dir+'.webp'};
};
function select(root,readFile=fs.readFileSync,sourceDir=path.join(root,'archive')){
  try{
    const pins=JSON.parse(readFile(path.join(sourceDir,'public-photo-release.json'),'utf8')).objects;
    const verified=rows.map(row=>{
      const pin=pins?.[row.slug];
      const bytes=readFile(path.join(sourceDir,row.slug,'info.json'));
      if(!pin||pin.gallery_owner||pin.record_sha256!==row.record||sha(bytes)!==row.record)return null;
      const record=JSON.parse(bytes);
      const photo=record.photos?.[row.view-1];
      const keys=assets(row);
      if(record.slug!==row.slug||record.shop_item||record.category!=='Copper'||
        photo?.key!==keys.full||photo.small?.key!==keys.small||
        !photo.alt?.en||!photo.alt?.fr||!photo.small.width||!photo.small.height||
        !Array.isArray(pin.assets)||
        !['small','full'].every(kind=>pin.assets.some(a=>a.path==='/'+keys[kind]&&a.sha256===row[kind])&&
          sha(readFile(path.join(root,keys[kind])))===row[kind]))return null;
      return {slug:row.slug,photo,keys};
    });
    // The question is a two-object comparison. Never display one proof alone.
    return verified.every(Boolean)?verified:[];
  }catch(e){if(e.code==='ENOENT')return [];throw e;}
}
function render(root,locale,readFile){
  const c=Object.hasOwn(copy,locale)?copy[locale]:null;
  if(!c)return '';
  const evidence=select(root,readFile);
  if(evidence.length!==rows.length)return '';
  return `<section class="guide-section" id="${anchor}" aria-labelledby="${anchor}-title">
    <h2 id="${anchor}-title">${esc(c.title)}</h2>
    <p>${esc(c.lead)}</p><p><strong>${esc(c.scope)}</strong></p>
    <div class="guide-archive-grid">${evidence.map(({slug,photo,keys},i)=>`<article class="guide-preview-card guide-archive-card">
      <h3>${esc(c.headings[i])}</h3>
      <figure class="guide-archive-card-media"><a href="/${keys.full}"><img src="/${keys.small}" width="${photo.small.width}" height="${photo.small.height}" loading="lazy" decoding="async" alt="${esc(photo.alt[locale])}"><span>${esc(c.full)}</span></a></figure>
      <p>${esc(c.details[i])}</p>
      <p><a href="../archive/${slug}.html">${esc(c.owner)}</a></p>
    </article>`).join('')}</div>
    <p class="guide-note">${esc(c.ask)}</p>
  </section>`;
}
// The archive renderer also proves that the two exact objects have native
// pages in this build. Alternate fixture trees or linked catalogue entries
// cannot inherit navigation from the real source directory.
function prepare({sourceDir,outRoot,records,linked},readFile){
  const evidence=select(outRoot,readFile,sourceDir);
  return evidence.length===rows.length&&evidence.every(proof=>
    !linked.has(proof.slug)&&records.some(o=>o.slug===proof.slug&&!o.shop_item&&o.category==='Copper'&&
      o.photos?.some(p=>p.key===proof.keys.full&&p.small?.key===proof.keys.small)))?evidence:[];
}
function back(evidence,object,locale,escape=esc){
  const c=Object.hasOwn(copy,locale)?copy[locale]:null;
  if(!c||object?.shop_item||object?.category!=='Copper'||!rows.some(r=>r.slug===object.slug))return '';
  if(evidence.length!==rows.length)return '';
  const proof=evidence.find(r=>r.slug===object.slug);
  if(!proof||!object.photos?.some(p=>p.key===proof.keys.full&&p.small?.key===proof.keys.small))return '';
  return `<p><a href="../guides/vintage-french-copper-cookware.html#${anchor}">${escape(c.back)}</a></p>`;
}
module.exports={anchor,rows,select,prepare,render,back};
