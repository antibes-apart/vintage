'use strict';

const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const specimen='vintage-cousances-by-le-creuset-oval-cocotte-flame';
const item='collection/'+specimen+'.html';
const guide='guides/european-enamelled-cast-iron-makers.html';
const anchor='cc-cocotte-28-component-marks';
const photos=Object.freeze({
 lid:['10.jpg','98349db8870a67b544169ac5fbd55eb58aaecd23cb4c6f325a82d28ff9bbfbae'],
 base:['6.jpg','e008577469ea18ace9fd1ec4c6ec2e8c939e677f02424f91fa1812b18240bd53'],
 long:['4.jpg','ba064d6a80c3a5044a5fff038e735574aaa5c755069216a3179121a84221cdbd'],
 short:['5.jpg','a8c90a2e111250fd39c522206d9611539a4ea62e20dea19a1a0af9b76d809bf5']
});
const recordSha='23c5bf363df7b44aa4028f101ca7f816e0ddb7d1890a9a3f40560edfa6abd1b0';
const source=file=>'items/'+specimen+'/'+file;
const sha=b=>createHash('sha256').update(b).digest('hex');
const strip=h=>h.replace(/\n?<!--cocotte-28-components:(guide|item)-->[\s\S]*?<!--\/cocotte-28-components:\1-->/g,'');
const block=(kind,h)=>'\n<!--cocotte-28-components:'+kind+'-->'+h+'<!--/cocotte-28-components:'+kind+'-->';
const count=(html,s)=>html.split(s).length-1;

// An already sold, exact public catalogue specimen is evidence, not inventory.
// Revoke the optional comparison if any reviewed record, image or status changes.
function eligible(root,manifest,reader=f=>fs.readFileSync(f)){
 try{
  if(!Array.isArray(manifest?.items)||!Array.isArray(manifest.selection)||manifest.selection.some(x=>x.id===specimen))return false;
  const matches=manifest.items.filter(x=>x.id===specimen);
  if(matches.length!==1)return false;
  const row=matches[0];
  if(row.sold!==true||row.curated||row.hidden||row.category!=='Cocottes')return false;
  const raw=reader(path.join(root,source('info.json'))),record=JSON.parse(raw);
  if(sha(raw)!==recordSha||record.sold!==true||record.issueNumber!==80)return false;
  return Object.values(photos).every(([file,hash])=>row.images?.includes(source(file))&&sha(reader(path.join(root,source(file))))===hash);
 }catch{return false;}
}
const copy={
 en:{title:'Cousances 28 on the lid, 12 under the body: one photographed example',
  marks:'On this sold oval cocotte, the lid underside reads 28 above COUSANCES, with LE CREUSET and FRANCE and visible condensation studs. The separate exterior base reads COUSANCES, 12 and MADE IN FRANCE in a circular mark.',
  measurement:'The two tape photographs show an opening of approximately 28–29 cm along the long axis and 22 cm across the short axis, excluding handles. These are approximate readings of this pot only, not dimensions of the lid seating ledge.',
  caveat:'Do not interpret 12 as a diameter or assume that the different numbers establish a replacement lid match, original pairing, a production date or a universal size rule.',
  labels:{lid:'Lid underside with 28, COUSANCES and LE CREUSET',base:'Exterior base with COUSANCES, 12 and MADE IN FRANCE',long:'Tape across the long axis of the opening',short:'Tape across the short axis of the opening'},
  reference:'View the sold specimen and its photographs (reference only)',back:'Compare this 28/12 example and other numbered cocotte references'},
 fr:{title:'Cousances 28 sous le couvercle, 12 sous la cuve : un exemple photographié',
  marks:'Sur cette cocotte ovale vendue, le dessous du couvercle porte 28 au-dessus de COUSANCES, ainsi que LE CREUSET et FRANCE, avec des picots de condensation visibles. Le fond extérieur photographié séparément porte COUSANCES, 12 et MADE IN FRANCE dans un marquage circulaire.',
  measurement:'Les deux photos du mètre montrent une ouverture d’environ 28 à 29 cm sur le grand axe et 22 cm sur le petit axe, hors anses. Ce sont des lectures approximatives propres à cette cuve, et non les dimensions de la portée du couvercle.',
  caveat:'Ne déduisez pas un diamètre du 12. Ces deux nombres différents ne prouvent ni la compatibilité d’un autre couvercle, ni l’association d’origine, ni une date de fabrication, ni une règle universelle de taille.',
  labels:{lid:'Dessous du couvercle marqué 28, COUSANCES et LE CREUSET',base:'Fond extérieur marqué COUSANCES, 12 et MADE IN FRANCE',long:'Mètre dans le grand axe de l’ouverture',short:'Mètre dans le petit axe de l’ouverture'},
  reference:'Voir la fiche vendue et ses photographies (pour référence uniquement)',back:'Comparer cet exemple 28/12 et les autres marquages de cocottes'}
};
function render(lang,kind,esc){
 const t=copy[lang],href=k=>'../../'+source(photos[k][0]);
 const photoLinks=keys=>keys.map(k=>'<a href="'+esc(href(k))+'">'+esc(t.labels[k])+'</a>').join(' · ');
 if(kind==='item')return '<aside class="guide-note" id="'+anchor+'-product"><h3>'+esc(t.title)+'</h3><p>'+esc(t.marks)+'</p><p>'+esc(t.measurement)+'</p><p>'+photoLinks(['lid','base','long','short'])+'</p><p>'+esc(t.caveat)+' <a href="../'+guide+'#'+anchor+'">'+esc(t.back)+'</a></p></aside>';
 const figures=['lid','base'].map(k=>'<figure><a href="'+esc(href(k))+'"><img src="'+esc(href(k))+'" width="1200" height="1600" loading="lazy" decoding="async" style="width:100%;height:auto" alt="'+esc(t.labels[k])+'"></a><figcaption>'+esc(t.labels[k])+'</figcaption></figure>').join('');
 return '<details class="guide-section" id="'+anchor+'"><summary>'+esc(t.title)+'</summary><p>'+esc(t.marks)+'</p><div class="guide-archive-grid">'+figures+'</div><p>'+esc(t.measurement)+' '+photoLinks(['long','short'])+'</p><p>'+esc(t.caveat)+'</p><p><a href="../'+item+'">'+esc(t.reference)+'</a></p></details>';
}
function update(root,manifest,esc){
 const pages=[];
 const expected=[{route:guide,kind:'guide',mount:'<!--/number-locations-->'},{route:item,kind:'item',mount:/<p class="sold-note">[^\n]*<\/p>/}];
 for(const lang of ['en','fr'])for(const spec of expected){
  const file=path.join(root,lang,spec.route);
  if(!fs.existsSync(file))continue;
  const original=fs.readFileSync(file,'utf8'),html=strip(original);
  pages.push({...spec,lang,file,original,html});
 }
 const valid=p=>{
  const h=p.html,canonical='rel="canonical" href="https://cookandcollect.eu/'+p.lang+'/'+p.route+'"';
  if(count(h,canonical)!==1||count(h,'rel="canonical"')!==1||!h.includes('<html lang="'+p.lang+'">')||
     /<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(h)||h.split(p.mount).length!==2||h.includes('id="'+anchor))return false;
  return p.kind==='guide'?h.includes('id="cc-cocotte-number-locations"'):
   h.includes('data-item-id="'+specimen+'"')&&h.includes('data-item-status="sold"')&&h.includes('data-purchasable="false"')&&
   h.includes('"availability":"https://schema.org/SoldOut"')&&!/data-enquiry="(?:purchase|offer)"/.test(h);
 };
 const ready=pages.length===4&&eligible(root,manifest)&&pages.every(valid);
 for(const p of pages){
  const next=ready?p.html.replace(p.mount,m=>m+block(p.kind,render(p.lang,p.kind,esc))):p.html;
  if(next!==p.original)fs.writeFileSync(p.file,next);
 }
 return ready;
}
module.exports={specimen,item,guide,anchor,photos,recordSha,eligible,render,strip,update};
