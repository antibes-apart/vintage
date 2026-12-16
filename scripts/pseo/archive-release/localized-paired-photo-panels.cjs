'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const source=require('./champagne-handle-views.json');
const domain='https://cookandcollect.eu';
const key=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const roles=['exterior','interior'];
const roleDescription={exterior:/ring handle|attachment on the side/i,interior:/interior/i};
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

const copy={
 it:{
  title:'Prima di acquistare: guarda l’attacco delle maniglie da fuori e da dentro',
  intro:'Una foto di lato mostra l’anello, ma non la parete del secchiello dietro l’attacco. Le coppie qui sotto mostrano due punti di vista dello stesso pezzo.',
  parts:{
   pommery:{
    title:'Secchiello blu con scritta Pommery',
    observation:'Fuori si vede l’anello blu vicino al bordo. Dentro si distinguono piccoli punti chiari sui fianchi, all’altezza degli attacchi. La foto d’insieme non mostra come siano fissati.',
    photos:['Anello blu e attacco visti di lato','Parete interna con punti chiari sotto il bordo']
   },
   'veuve-clicquot':{
    title:'Secchiello Veuve Clicquot Ponsardin',
    observation:'Da fuori l’anello è in primo piano e copre parte dell’attacco. Da dentro si vedono piccoli punti chiari vicino al bordo, ma senza un primo piano non si può collegare ciascun punto a ciò che si vede all’esterno.',
    photos:['Anello e attacco sul fianco del secchiello','Vista dall’alto della parete interna']
   }
  },
  ask:'Chiedi un primo piano dell’attacco dall’esterno e uno della parete interna alla stessa altezza. Fatti indicare se si tratta del lato destro o sinistro rispetto alla scritta, così confronti lo stesso lato.',
  note:'Le foto documentano due pezzi d’archivio, non in vendita. Non bastano a stabilire la tenuta dell’attacco, il materiale, il produttore o l’età del secchiello.',
  link:'Apri la scheda d’archivio (in inglese)'
 },
 de:{
  title:'Vor dem Kauf: Griffbefestigungen von außen und innen ansehen',
  intro:'Von der Seite sieht man den Ring, aber nicht die Wand hinter seiner Befestigung. Jedes Bildpaar zeigt zwei Ansichten desselben Kühlers.',
  parts:{
   pommery:{
    title:'Blauer Kühler mit Pommery-Schriftzug',
    observation:'Außen ist der blaue Ring nahe am Rand zu sehen. Innen fallen helle Punkte an beiden Seiten auf Höhe der Befestigungen auf. Die Übersichtsaufnahme zeigt nicht, wie sie befestigt sind.',
    photos:['Blauer Ring mit Befestigung von der Seite','Innenwand mit hellen Punkten unter dem Rand']
   },
   'veuve-clicquot':{
    title:'Kühler mit Veuve-Clicquot-Ponsardin-Schriftzug',
    observation:'Der Ring liegt im Vordergrund und verdeckt einen Teil seiner Befestigung. Innen sieht man kleine helle Punkte nahe am Rand. Ohne eine Nahaufnahme lässt sich nicht jeder Punkt eindeutig der Außenseite zuordnen.',
    photos:['Ring und Befestigung von der Seite','Blick von oben auf die Innenwand']
   }
  },
  ask:'Bitten Sie um eine Nahaufnahme der Befestigung von außen und eine der Innenwand auf derselben Höhe. Lassen Sie angeben, ob die rechte oder die linke Seite vom Schriftzug aus gezeigt wird, damit Sie dieselbe Stelle vergleichen.',
  note:'Die Fotos zeigen zwei Archivstücke, die nicht zum Verkauf stehen. Sie belegen weder die Belastbarkeit der Griffe noch Material, Hersteller oder Alter des Kühlers.',
  link:'Zum Archivstück (Englisch)'
 }
};

function select(root, verified, settings=source) {
 if(!key.test(settings.id)||settings.cases.length<2||settings.cases.length>6||
    new Set(settings.cases.map(x=>x.id)).size!==settings.cases.length||
    new Set(settings.cases.map(x=>x.specimen)).size!==settings.cases.length) return [];
 const sourceDir=path.join(root,'archive');
 const pins=JSON.parse(fs.readFileSync(path.join(sourceDir,'public-photo-release.json'),'utf8')).objects;
 const out=[];
 for(const c of settings.cases){
  if(!key.test(c.id)||!key.test(c.specimen)||c.views.length!==roles.length||
     c.views.some((v,i)=>v.role!==roles[i])||new Set(c.views.map(v=>v.asset.path)).size!==roles.length) return [];
  let record;
  try { record=JSON.parse(fs.readFileSync(path.join(sourceDir,c.specimen,'info.json'),'utf8')); }
  catch(e){if(e.code==='ENOENT') return []; throw e;}
  const href=`/en/archive/${c.specimen}.html`;
  if(record.slug!==c.specimen||record.category!==settings.category||!verified(href)) return [];
  const photos=selectPhotoEvidence({
   specs:c.views.map(({role,asset})=>({group:c.id,feature:role,asset,specimen:c.specimen,recordSha256:c.recordSha256})),
   records:[record],owners:[{objects:[record]}],pins,linked:new Map(),sourceDir,outRoot:root,features:{[c.id]:roles}
  });
  if(photos.length!==roles.length||photos.some(p=>!roleDescription[p.feature].test(p.alt.en))) return [];
  out.push({id:c.id,href,photos});
 }
 return out;
}

function render(cases,locale,id=source.id) {
 if(!cases.length||!Object.hasOwn(copy,locale)||!key.test(id)) return '';
 const t=copy[locale];
 if(cases.some(x=>!Object.hasOwn(t.parts,x.id))) return '';
 return `<section class="guide-section" id="${id}" aria-labelledby="${id}-title">
 <h2 id="${id}-title">${escape(t.title)}</h2><p>${escape(t.intro)}</p>
 ${cases.map(c=>{const x=t.parts[c.id];return `<article class="guide-subsection">
 <h3>${escape(x.title)}</h3><p>${escape(x.observation)}</p>
 <div class="guide-figure-pair">${c.photos.map(({feature,image,width,height},i)=>`<figure class="guide-figure guide-figure-full" data-paired-view="${feature}">
 <img src="${escape(image)}" width="${width}" height="${height}" loading="lazy" decoding="async" alt="${escape(x.photos[i])}">
 <figcaption>${escape(x.photos[i])}</figcaption></figure>`).join('')}</div>
 <p><a href="${escape(c.href)}">${escape(t.link)}</a></p></article>`;}).join('')}
 <p>${escape(t.ask)}</p><p class="guide-note">${escape(t.note)}</p>
 </section><!-- /paired-photo-panel -->`;
}

function apply(root,{active,read,verified},settings=source) {
 const owners=Object.entries(settings.owners);
 if(owners.length!==2||owners.some(([locale,v])=>!Object.hasOwn(copy,locale)||
   !active.some(r=>r.route===v.route&&r.locale===locale&&r.intentId===v.intentId))) return new Map();
 const cases=select(root,verified,settings);
 if(!cases.length) return new Map();
 const pages = [];
 for(const [locale,owner] of owners){
  const html=read(owner.route);
  const marker='<section class="guide-references"';
  const insert=render(cases,locale,settings.id);
  if(!insert||!html||!html.includes(`<html lang="${locale}">`)||
     !html.includes(`<link rel="canonical" href="${domain+owner.route}">`)||
     !html.includes(`name="cc-archive-guide" content="${owner.intentId}"`)||
     /name="robots"[^>]*noindex/i.test(html)||html.includes(`id="${settings.id}"`)||
     html.split(marker).length!==2) return new Map();
  pages.push([owner.route,html.replace(marker,()=>insert+marker)]);
 }
 return new Map(pages);
}

module.exports={select,render,apply};
