'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const configured=require('./set-inclusion-evidence.json');
// Text-only wayfinding. The Nomar record is not a source for the comparison photos.
const nomar='nomar-cast-iron-fondue-set-with-floral-motif-c719f0';
function hasNomarReference({records,linked,sourceDir}){
 if(linked.has(nomar)||!records.some(r=>r.slug===nomar&&!r.shop_item&&r.category==='Fondues'))return false;
 try{
  const bytes=fs.readFileSync(path.join(sourceDir,nomar,'info.json'));
  return createHash('sha256').update(bytes).digest('hex')==='f0432974ffc956fc1dbcf5623a63c87c0a4368bdf9e5ea7d3c7d956ec9013c74';
 }catch(err){if(err.code==='ENOENT')return false;throw err;}
}
const anchor='cc-set-inclusion';
const kind={
 'shown-together':['Shown together','Photographiés ensemble'],
 'shown-apart':['Shown apart','Photographiés séparément'],
 'attachment-visible':['Visible connection point','Point de liaison visible']
};
const shelves={
 'coffee-tea':{owner:null,route:'./',id:'cc-set-include-coffee-tea',categories:['Other'],
  title:['Coffee and tea groups: which serving pieces are shown?', 'Services à café et à thé : quelles pièces de service voit-on ?']},
 'fondue':{owner:null,route:'./',id:'cc-set-include-fondue',categories:['Fondues'],
  title:['Fondue groups: pot, ring, stand and separate pieces', 'Services à fondue : caquelon, anneau, support et accessoires distincts']},
 'table-accessories':{owner:'vintage-grill-plates-and-pans',route:'reference-vintage-grill-plates-and-pans.html',id:'cc-set-include-accessories',categories:['Grill Pans','Tea Light Holders'],
  title:['Table accessories: distinguish the insert from its base','Accessoires de table : distinguer la grille ou le panneau de son support']}
};
const labels={
 'pouring-and-cups':['Pouring vessel, cups and saucers in the frame','Récipient verseur, tasses et soucoupes visibles'],
 'covered-and-pouring':['Covered and pouring pieces in the same group','Pièces couvertes et pièces verseuses dans le même groupe'],
 'open-support':['Open support visible below the vessel','Support ajouré visible sous le récipient'],
 'separate-forks':['Forks in a separate tray','Fourchettes dans un plateau séparé'],
 'cover-beside-vessel':['Cover and ring shown separately','Couvercle et anneau photographiés à part'],
 'ring-and-support-apart':['Ring and stand visible separately','Anneau et support visibles séparément'],
 'support-openings':['Three open spaces around the central ring of the support','Trois ouvertures autour de l’anneau central du support'],
 'scalloped-ring-aperture':['Scalloped inner edge of the separate ring','Bord intérieur festonné de l’anneau séparé'],
 'ribbed-plate-and-pot':['Separate ribbed plate and open pot side by side','Plaque striée distincte et caquelon ouvert côte à côte'],
 'two-support-positions':['Two exposed support positions on a shared base','Deux emplacements de support dégagés sur le même socle'],
 'ring-stand-and-base-apart':['Separate ring and stand beside the underside of the pot','Anneau et support séparés à côté du fond du caquelon'],
 'separate-panel':['Panel lifted off and shown alongside the base','Panneau retiré et posé à côté du socle'],
 'grid-over-tray':['Slotted grid above a recessed tray','Grille ajourée au-dessus d’un bac creux'],
 'open-tray':['Tray with the grid taken away','Bac photographié sans sa grille'],
 'wire-grid-over-tray':['Wire grid above a recessed tray','Grille en fils au-dessus d’un bac creux'],
};
const c={
 en:{
 parts:'Which ring is shown? Follow the edge of the opening. On the orange piece the scallops face inwards. On the red stand three broad openings surround a smaller central ring.',
 forks:'Count the forks separately from the openings. In the yellow tray, follow each dark handle up to its two tines. In the other tray, follow each floral handle to the right. Both photos show six forks. Neither tells you how many came with a particular pot.',
 fromNomar:'Compare rings, stands and fork trays in other archived sets',
 title:'What is actually included in a multi-piece listing?',lead:'An archive group shows only what could be documented together or apart. It does not certify a factory set, a complete inventory, safe use, compatibility or current availability.',
 steps:['Ask for a single photo of every piece included in the asking price, laid out separately. Keep the pot, cover, support and accessories in the same frame.',
 'Ask for a second photograph of visible contact points with the pieces apart. Similar colours and decorative patterns do not prove that the parts started together.',
 'If a fork box, saucer, tray or illustrated accessory is shown, ask whether that exact piece is included. A separate box or an empty space in the tray is not proof of missing original pieces.'],
 open:'Open the archive record',photo:'Open full photograph',back:'See the set and component comparison',checklist:'See the inclusion checklist', guide:['../guides/vintage-le-creuset-fondue-sets.html','Read the existing fondue buyer guide'],note:'Archive documentation only, not for sale. Original association and completeness remain unverified.'},
 fr:{
 parts:'Comment distinguer la collerette du support ? Sur la pièce orange, les festons bordent l’ouverture centrale. Sur le support rouge, trois grandes ouvertures entourent un petit anneau central.',
 forks:'Pour compter les fourchettes, suivez les manches sans vous fier au nombre d’ouvertures. Dans le plateau jaune, les deux dents de chaque fourchette sont en haut, les manches foncés en bas. Dans l’autre plateau, les manches fleuris sont à gauche. On compte six fourchettes sur chaque photo, sans pouvoir en déduire le nombre fourni à l’origine avec un caquelon.',
 fromNomar:'Comparer les collerettes, supports et plateaux de fourchettes d’autres services en archive',
 title:'Qu’est-ce qui est réellement compris dans un lot ?',lead:'Une archive montre ce qui a pu être photographié ensemble ou séparément. Elle ne confirme ni un ensemble d’origine, ni une liste complète, ni l’aptitude à l’usage, ni la compatibilité ou la disponibilité.',
 steps:['Demandez une seule photo de toutes les pièces comprises dans le prix annoncé, disposées séparément. Le récipient, le couvercle, le support et les accessoires doivent tenir dans le même cadre.',
 'Demandez une seconde photo des points de contact visibles lorsque les pièces sont séparées. La même couleur ou le même décor ne prouve pas qu’elles allaient ensemble à l’origine.',
 'Si un coffret de fourchettes, une soucoupe, un plateau ou un accessoire illustré apparaît, demandez si cette pièce précise est comprise. Un coffret à part ou une place vide ne prouve pas qu’un élément d’origine manque.'],
 open:'Voir la fiche d’archive',photo:'Ouvrir la photo en grand',back:'Voir la comparaison des ensembles et de leurs pièces',checklist:'Voir la liste des pièces à faire confirmer',guide:['../guides/pieces-service-fondue-le-creuset-vintage.html','Voir le guide d’achat des services à fondue'],note:'Documentation d’archive, non proposée à la vente. L’association d’origine et la composition complète ne sont pas vérifiées.'}
};
const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join()===keys.slice().sort().join();
const id=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
function pick(inputs,bundle=configured){
 if(!shape(bundle,['version','shelves'])||bundle.version!==1||!Array.isArray(bundle.shelves)||bundle.shelves.length>3)throw Error('Invalid set-inclusion evidence');
 const profiles=new Map(), profileIds=new Set(), owned=new Set();
 const bySlug=new Map(inputs.records.map(r=>[r.slug,r]));
 for(const group of bundle.shelves){
  if(!shape(group,['id','cards'])||!Object.hasOwn(shelves,group.id)||profileIds.has(group.id)||!Array.isArray(group.cards)||group.cards.length<2||group.cards.length>5)throw Error('Invalid set evidence owner or cohort');
  profileIds.add(group.id);
  const scope=shelves[group.id], seen=new Set(), rows=[];
  const owner=scope.owner?inputs.themes.find(t=>t.id===scope.owner):null;
  if(scope.owner&&!owner)continue;
  for(const entry of group.cards){
   if(!shape(entry,['specimen','recordSha256','observations'])||!id(entry.specimen)||!hash(entry.recordSha256)||seen.has(entry.specimen)||owned.has(entry.specimen)||!Array.isArray(entry.observations)||!entry.observations.length||entry.observations.length>3)throw Error('Invalid or duplicate set owner');
   seen.add(entry.specimen);owned.add(entry.specimen);
   const record=bySlug.get(entry.specimen);const photoRows=[];const knownParts=new Set();
   if(!record||!scope.categories.includes(record.category))continue;
   for(const obs of entry.observations){
    if(!shape(obs,['relation','feature','small','full'])||!Object.hasOwn(kind,obs.relation)||!Object.hasOwn(labels,obs.feature)||knownParts.has(obs.feature)||
      [obs.small,obs.full].some(a=>!shape(a,['path','sha256'])||typeof a.path!=='string'||!hash(a.sha256)))throw Error('Invalid observed set relation or proof');
    knownParts.add(obs.feature);
    const prefix='/img/archive-specimens/'+entry.specimen+'/';
    if(!obs.small.path.startsWith(prefix)||!/^view-[1-9][0-9]*-small\.webp$/.test(obs.small.path.slice(prefix.length))||obs.full.path!==obs.small.path.replace('-small.webp','.webp'))throw Error('Invalid or cross-owner set evidence image');
    const [item]=selectPhotoEvidence({...inputs,owners:[{objects:[record]}],specs:[{group:'inclusion',feature:obs.feature,specimen:entry.specimen,recordSha256:entry.recordSha256,asset:obs.small}],features:{inclusion:Object.keys(labels)}});
    const pin=inputs.pins[entry.specimen];
    if(!item||!pin?.assets.some(a=>a.path===obs.full.path&&a.sha256===obs.full.sha256))continue;
    try{if(createHash('sha256').update(fs.readFileSync(path.join(inputs.outRoot,obs.full.path.slice(1)))).digest('hex')!==obs.full.sha256)continue;}
    catch(e){if(e.code==='ENOENT')continue;throw e;}
    photoRows.push({...item,relation:obs.relation,full:obs.full.path});
   }
   if(photoRows.length===entry.observations.length)rows.push({specimen:entry.specimen,photos:photoRows});
  }
  if(rows.length===group.cards.length&&rows.length>=2&&new Set(rows.flatMap(r=>r.photos.map(p=>p.feature))).size>=2)profiles.set(group.id,{...scope,rows});
 }
 const fondue=profiles.get('fondue');
 if(fondue){
  const photos=fondue.rows.flatMap(r=>r.photos);
  const grey='grey-fondue-pot-with-red-open-support-and-separate-forks';
  const targets=[
   ['ring','orange-fondue-pot-with-scalloped-ring-and-domed-cover',3,'scalloped-ring-aperture','Orange ring','Collerette orange'],
   ['stand',grey,3,'support-openings','Red stand','Support rouge'],
   ['dark',grey,2,'separate-forks','Dark handles','Manches foncés'],
   ['floral','white-floral-fondue-pot-with-separate-ring-and-fork-tray',3,'separate-forks','Floral handles','Manches fleuris']
  ].map(([key,slug,n,feature,en,fr])=>({
   id:'cc-fondue-detail-'+key,labels:[en,fr],
   photo:photos.find(p=>p.feature===feature&&p.full===`/img/archive-specimens/${slug}/view-${n}.webp`)
  }));
  if(targets.every(t=>t.photo)){
   fondue.compareParts=targets;
   for(const target of targets)target.photo.detailId=target.id;
  }
  fondue.fromNomar=fondue.compareParts&&hasNomarReference(inputs);
 }
 return profiles;
}
function renderDetails(targets,copy,L,e){
 if(!targets)return '';
 const link=t=>`<a href="#${t.id}">${e(t.labels[L])}</a>`;
 return `<div data-fondue-parts><p>${e(copy.parts)}</p><p>${link(targets[0])} · ${link(targets[1])}</p>
 <p>${e(copy.forks)}</p><p>${link(targets[2])} · ${link(targets[3])}</p></div>`;
}
function render(profiles,owner,locale,escape){
 const copy=c[locale];if(!copy)return '';
 const e=escape,L=locale==='fr'?1:0;
 const sections=[...profiles.values()].filter(p=>p.owner===owner).map(p=>`<section class="archive-section cc-compare" id="${p.id}" aria-labelledby="${p.id}-title"><h2 id="${p.id}-title">${e(p.title[L])}</h2><p>${e(copy.note)}</p>${renderDetails(p.compareParts,copy,L,e)}<div class="cc-cards">${p.rows.map(r=>`<article><p><a href="${e(r.specimen)}.html">${e(copy.open)} · ${e(r.photos[0].alt[locale])}</a></p>${r.photos.map(photo=>`<figure data-set-relation="${photo.relation}"${photo.detailId?` id="${photo.detailId}"`: ''}><a href="${e(photo.full)}"><img src="${e(photo.image)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async" alt="${e(photo.alt[locale])}"><span>${e(copy.photo)}</span></a><figcaption>${e(kind[photo.relation][L])} : ${e(labels[photo.feature][L])}</figcaption></figure>`).join('')}</article>`).join('')}</div><p><a href="./#${anchor}">${e(copy.checklist)}</a></p></section>`).join('');
 if(owner!==null||!profiles.size)return sections;
 return `<section class="archive-section cc-compare" id="${anchor}" aria-labelledby="${anchor}-title"><h2 id="${anchor}-title">${e(copy.title)}</h2><p>${e(copy.lead)}</p><ol>${copy.steps.map(x=>`<li>${e(x)}</li>`).join('')}</ol><ul>${[...profiles.values()].map(p=>`<li><a href="${p.route}#${p.id}">${e(p.title[L])}</a></li>`).join('')}</ul>${profiles.has('fondue')?`<p><a href="${copy.guide[0]}">${e(copy.guide[1])}</a></p>`:''}</section>`+sections;
}
function back(profiles,specimen,locale,esc){
 const copy=c[locale];if(!copy)return '';
 const fondue=profiles.get('fondue');
 if(specimen===nomar&&fondue?.fromNomar)return `<p><a href="./#${fondue.id}">${esc(copy.fromNomar)}</a></p>`;
 return [...profiles.values()].filter(p=>p.rows.some(r=>r.specimen===specimen)).map(p=>`<p><a href="${p.route}#${p.id}">${esc(copy.back)}</a></p>`).join('');
}
module.exports={pick,render,back,anchor};
