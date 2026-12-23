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
// Historical process context is a bounded editorial comparison, not a model or
// date attribution. Both already-qualified photo pairs and the exact amber
// specimen's separate base view must survive the existing release gates.
const enamelAnchor='cc-enamel-process-context';
const amber='rounded-amber-cocotte-with-brown-transition-and-pale-interior';
const grey='pale-grey-oval-cocotte-with-dark-interior-and-ringed-lid';
const enamelBase=Object.freeze({
  specimen:amber,
  recordSha256:'a32da87080afe22f7d211faff74f7d4d7a5291af780cc95c60e83d0dcd754dae',
  small:{path:'/img/archive-specimens/'+amber+'/view-4-small.webp',sha256:'0e1296eccff6478d14836b90e8e0f47df979406ad0f4a88933d463457643f3b7'},
  full:{path:'/img/archive-specimens/'+amber+'/view-4.webp',sha256:'1c6e708e0e5525965d5885f2361bd251d0ae837432245cae1687ff33dd56282a'}
});
const enamelSource='https://patents.google.com/patent/FR2718754A1/fr';
const enamelCopy={
 en:{
  title:'Can a two-tone enamel finish identify a maker or date?',
  answer:'No. The published process can guide which surfaces to photograph, but a similar colour arrangement is not a maker, model or date test.',
  document:'One documented process is French patent application FR2718754A1, published on 20 October 1995. Its title leaf names STAUB (S.A.) as applicant and Jean-Marc Vogt as inventor. Claim 1 describes a first enamel coat and firing, followed by separate treatment of the grips and inside and two shades on different outside regions, with one shade also applied to the base.',
  compare:'The amber reference above appears lighter low on its body and darker near the rim, with a pale interior. A separate photograph shows its grey central underside and the literal markings 20, nomar and FRANCE. The pale-grey oval reference has a dark interior instead. These observed differences do not establish which process, factory or year produced either piece.',
  action:'Record three surfaces separately: the upper and lower body bands in diffuse light, the whole uncovered interior, and the underside including any lettering. Include both handle joins and use the same angle and light when comparing. The patent and the object are separate evidence; do not infer a 1990s manufacture date or link the nomar mark to STAUB.',
  source:'Published patent record FR2718754A1 (claim 1)',
  caption:'Separate underside view: grey central base with literal 20, nomar and FRANCE.',
  back:'Compare the photographed finish with a documented enamel process'
 },
 fr:{
  title:'Un émail bicolore permet-il de reconnaître le fabricant ou l’époque ?',
  answer:'Non. Un procédé publié peut indiquer les surfaces à photographier, mais un agencement de couleurs similaire ne permet pas de reconnaître le fabricant, le modèle ou l’époque.',
  document:'Le document français FR2718754A1 est une demande de brevet publiée le 20 octobre 1995. Sa première page indique STAUB (S.A.) comme déposant et Jean-Marc Vogt comme inventeur. La revendication 1 décrit une première couche d’émail suivie d’une cuisson, puis le traitement séparé des anses et de l’intérieur ainsi que deux teintes sur différentes zones extérieures, dont une appliquée aussi au fond.',
  compare:'La référence ambrée ci-dessus paraît plus claire vers le bas de la cuve et brun plus sombre près du rebord, avec un intérieur clair. Une autre photo montre son fond central gris et les mentions littérales 20, nomar et FRANCE. La référence ovale gris clair présente au contraire un intérieur foncé. Ces différences observées ne permettent pas d’établir le procédé, l’usine ou l’année de fabrication de ces pièces.',
  action:'Relevez séparément trois surfaces : les zones haute et basse de la cuve en lumière diffuse, tout l’intérieur découvert et le dessous avec ses inscriptions. Photographiez aussi les jonctions des anses et comparez sous le même angle et éclairage. Le brevet et la pièce sont deux preuves distinctes ; n’en déduisez ni une fabrication dans les années 1990, ni un lien entre la marque nomar et STAUB.',
  source:'Demande de brevet publiée FR2718754A1 (revendication 1)',
  caption:'Vue séparée du dessous : fond central gris portant les mentions littérales 20, nomar et FRANCE.',
  back:'Comparer l’aspect photographié à un procédé d’émaillage documenté'
 }
};
function pickEnamelBase(inputs,owners){
 const p=enamelBase;
 const [visible]=selectPhotoEvidence({...inputs,owners,specs:[{group:'enamel-base',feature:'observed-base',specimen:p.specimen,recordSha256:p.recordSha256,asset:p.small}],features:{'enamel-base':['observed-base']}});
 const pin=inputs.pins[p.specimen];
 if(!visible||!pin?.assets.some(a=>a.path===p.full.path&&a.sha256===p.full.sha256))return null;
 try{if(!bytes(inputs.outRoot,p.full))return null;}catch(e){if(e.code==='ENOENT')return null;throw e;}
 return {...visible,full:p.full.path};
}
function enamelEvidence(rows){
 const pair=(r,id)=>r.outside.full===`/img/archive-specimens/${id}/view-1.webp`&&r.inside.full===`/img/archive-specimens/${id}/view-2.webp`;
 const a=rows.find(r=>r.specimen===amber&&pair(r,amber)&&r.outside.colour==='amber-brown'&&r.outside.pattern==='visible-transition'&&r.inside.colour==='off-white');
 const g=rows.find(r=>r.specimen===grey&&pair(r,grey)&&r.outside.colour==='pale-grey'&&r.inside.colour==='black');
 return a?.enamelBase&&g?{a,g}:null;
}
function renderEnamel(rows,locale,e){
 const proof=enamelEvidence(rows),c=enamelCopy[locale];if(!proof||!c)return '';
 const b=proof.a.enamelBase;
 return `<section class="archive-section" id="${enamelAnchor}" aria-labelledby="${enamelAnchor}-title"><h3 id="${enamelAnchor}-title">${e(c.title)}</h3><p><strong>${e(c.answer)}</strong></p><p>${e(c.document)} <a href="${enamelSource}">${e(c.source)}</a>.</p><p>${e(c.compare)}</p><div class="cc-cards"><figure data-enamel-base><a href="${e(b.full)}"><img src="${e(b.image)}" width="${b.width}" height="${b.height}" loading="lazy" decoding="async" alt="${e(b.alt[locale])}"><span>${e(copy[locale].more)}</span></a><figcaption>${e(c.caption)}</figcaption></figure></div><p>${e(c.action)}</p></section>`;
}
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
    if(chosen.inside&&chosen.outside){
      if(row.specimen===amber){const b=pickEnamelBase(inputs,owners);if(b)chosen.enamelBase=b;}
      rows.push({specimen:row.specimen,...chosen});
    }
  }
  return rows.length>=2&&new Set(rows.map(r=>r.outside.pattern)).size>=2&&new Set(rows.map(r=>r.inside.colour)).size>=2?rows:[];
}
function render(rows,themeId,locale,escape){
  const c=copy[locale],l=locale==='fr'?1:0,e=escape;
  if(!c||themeId!==ownerId||!rows.length)return '';
  const figure=(photo,part)=>`<figure data-surface-view="${part}"><a href="${e(photo.full)}"><img src="${e(photo.image)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async" alt="${e(photo.alt[locale])}"><span>${e(c.more)}</span></a><figcaption>${e(c[part])}: ${e(vocabulary[photo.colour][l])} · ${e(vocabulary[photo.pattern][l])}</figcaption></figure>`;
  return `<section class="archive-section cc-compare" id="${anchor}" aria-labelledby="${anchor}-title"><h2 id="${anchor}-title">${e(c.title)}</h2><p>${e(c.desc)}</p><p><strong>${e(c.archive)}</strong></p>${rows.map(r=>`<div class="archive-section"><p><a href="${e(r.specimen)}.html">${e(c.see)} : ${e(r.outside.alt[locale])}</a></p><div class="cc-cards">${figure(r.outside,'outside')}${figure(r.inside,'inside')}</div></div>`).join('')}${renderEnamel(rows,locale,e)}<p>${e(c.guideTip)} <a href="../guides/vintage-cocotte-photo-checklist.html#cc-surface-photo-request">${e(c.guide)}</a></p></section>`;
}
function link(rows,locale,escape,specimen=null){const c=copy[locale];if(!c||!rows.length||(specimen&&!rows.some(r=>r.specimen===specimen)))return '';return `<p><a href="${owner}#${anchor}">${escape(c.back)}</a></p>`+(specimen&&[amber,grey].includes(specimen)&&enamelEvidence(rows)?`<p><a href="${owner}#${enamelAnchor}">${escape(enamelCopy[locale].back)}</a></p>`:'');}
module.exports={pick,render,link,anchor,owner,enamelAnchor,enamelSource};
