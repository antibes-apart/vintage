'use strict';

const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const specimen='vintage-andr-cousances-cocotte-by-le-creuset-white';
const item='collection/'+specimen+'.html';
const guide='guides/european-enamelled-cast-iron-makers.html';
const anchor='cc-cousances-ac-20-component-marks';
const photos=Object.freeze({
 lid:['2.jpg','bfe5a33162aab2d3981687cfe46fea511ce2fb083c7053684112b8573bafc66a'],
 base:['8.jpg','7280d550799fef780069c3d801746a6658b00b922e64d93f072e7a8742a272d8'],
 tape:['5.jpg','078846000b1d7d7d0cf5c6a10a31f1070ca9de5f165c592e1c79cfc18f3d53fe']
});
const recordSha='371f2801f5153f07f83014c2e0a1b6879099742d3f8f815490c8831175a7b479';
const source=file=>'items/'+specimen+'/'+file;
const sha=b=>createHash('sha256').update(b).digest('hex');
const strip=h=>h.replace(/\n?<!--cousances-ac-20-components:(guide|item)-->[\s\S]*?<!--\/cousances-ac-20-components:\1-->/g,'');
const block=(kind,h)=>'\n<!--cousances-ac-20-components:'+kind+'-->'+h+'<!--/cousances-ac-20-components:'+kind+'-->';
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
  if(sha(raw)!==recordSha||record.sold!==true||record.issueNumber!==82)return false;
  return Object.values(photos).every(([file,hash])=>row.images?.includes(source(file))&&sha(reader(path.join(root,source(file))))===hash);
 }catch{return false;}
}
const copy={
 en:{title:'André Cousances listing: 20 and an intertwined A/C monogram on two components',
  marks:'The white cocotte is listed as André Cousances. On the smooth inner face of its photographed lid, 20 and an intertwined A/C monogram appear opposite each other. On the separate exterior base, the same number and a similar monogram appear at opposite ends of the dark parallel ribs.',
  measurement:'The tape across the rim reads approximately 20 cm between the two rim positions, excluding handles. This is a reading for this photographed vessel, not the overall width or seating diameter.',
  caveat:'The 1961 study cited in the maker guide lists A.C. and André among Cousances brands. It does not date this example or establish a chronology of monograms. Matching numbers and monograms do not prove original pairing, lid compatibility or a universal size rule.',
  labels:{lid:'Lid underside with 20 and intertwined A/C monogram',base:'Parallel-ribbed base with 20 and intertwined A/C monogram',tape:'Tape across the opening, with nonzero starting reading'},
  reference:'View the sold white cocotte and its gallery (reference only)',back:'Compare this photographed A/C monogram and other numbered Cousances examples'},
 fr:{title:'Fiche André Cousances : 20 et monogramme A/C entrelacé sur deux pièces',
  marks:'La fiche présente cette cocotte blanche sous le nom André Cousances. Sur le revers lisse du couvercle photographié, le 20 et un monogramme A/C entrelacé sont opposés. Le fond extérieur, photographié séparément, porte le même nombre et un monogramme similaire de part et d’autre des nervures parallèles foncées.',
  measurement:'Le mètre indique environ 20 cm entre les deux bords de l’ouverture, hors anses. Cette lecture concerne ce récipient photographié, et non la largeur hors tout ou le diamètre de la portée du couvercle.',
  caveat:'L’étude de 1961 citée dans le guide des fabricants mentionne A.C. et André parmi les marques de Cousances. Elle ne date pas cet exemplaire et n’établit pas de chronologie des monogrammes. Des marquages et nombres correspondants ne prouvent ni l’association d’origine, ni la compatibilité des couvercles, ni une règle universelle de taille.',
  labels:{lid:'Revers du couvercle marqué 20 et monogramme A/C entrelacé',base:'Fond à nervures parallèles marqué 20 et monogramme A/C entrelacé',tape:'Mètre posé sur l’ouverture, lecture de départ non nulle'},
  reference:'Voir la cocotte blanche vendue et sa galerie (pour référence uniquement)',back:'Comparer ce monogramme A/C photographié et les autres exemples numérotés Cousances'}
};
function render(lang,kind,esc){
 const t=copy[lang],href=k=>'../../'+source(photos[k][0]);
 const photoLinks=keys=>keys.map(k=>'<a href="'+esc(href(k))+'">'+esc(t.labels[k])+'</a>').join(' · ');
 if(kind==='item')return '<aside class="guide-note" id="'+anchor+'-product"><h3>'+esc(t.title)+'</h3><p>'+esc(t.marks)+'</p><p>'+esc(t.measurement)+'</p><p>'+photoLinks(['lid','base','tape'])+'</p><p>'+esc(t.caveat)+' <a href="../'+guide+'#'+anchor+'">'+esc(t.back)+'</a></p></aside>';
 const figures=['lid','base'].map(k=>'<figure><a href="'+esc(href(k))+'"><img src="'+esc(href(k))+'" width="1200" height="1600" loading="lazy" decoding="async" style="width:100%;height:auto" alt="'+esc(t.labels[k])+'"></a><figcaption>'+esc(t.labels[k])+'</figcaption></figure>').join('');
 return '<details class="guide-section" id="'+anchor+'"><summary>'+esc(t.title)+'</summary><p>'+esc(t.marks)+'</p><div class="guide-archive-grid">'+figures+'</div><p>'+esc(t.measurement)+' '+photoLinks(['tape'])+'</p><p>'+esc(t.caveat)+'</p><p><a href="../'+item+'">'+esc(t.reference)+'</a></p></details>';
}
function update(root,manifest,esc){
 const pages=[];
 const expected=[{route:guide,kind:'guide',mount:'<!--/number-locations-->'},{route:item,kind:'item',mount:/<p class="sold-note">[^\n]*<\/p>/}];
 for(const lang of ['en','fr'])for(const spec of expected){
  const file=path.join(root,lang,spec.route);
  if(!fs.existsSync(file))continue;
  const original=fs.readFileSync(file,'utf8'),html=strip(original);
  // Use the end of the earlier optional comparison if present, without depending on its eligibility.
  const mount=spec.kind==='guide'&&html.includes('<!--/cocotte-28-components:guide-->')?'<!--/cocotte-28-components:guide-->':spec.mount;
  pages.push({...spec,mount,lang,file,original,html});
 }
 const valid=p=>{
  const h=p.html,canonical='rel="canonical" href="https://cookandcollect.eu/'+p.lang+'/'+p.route+'"';
  if(count(h,canonical)!==1||count(h,'rel="canonical"')!==1||!h.includes('<html lang="'+p.lang+'">')||
     /<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(h)||h.split(p.mount).length!==2||h.includes('id="'+anchor))return false;
  return p.kind==='guide'?h.includes('id="cc-cocotte-number-locations"')&&count(h,'<!--/number-locations-->')===1:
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
