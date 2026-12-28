'use strict';

const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const history=require('./history/load.cjs');
const historyData=require('./history/evidence.json');
const configured=require('./mark-photo-provenance.json');
const key=s=>typeof s==='string'&&s.length<=84&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const digest=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const shape=(o,n)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join()===n.slice().sort().join();
const plain=s=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=120&&!/[<>?\[\]\uFFFD\x00-\x1f]/.test(s);
const parts={
 'lid':{en:'Lid',fr:'Couvercle'},'body':{en:'Body',fr:'Corps'},'underside':{en:'Underside',fr:'Dessous'}
};
const roleText={
 'unknown-role':{en:'Role not established for this specimen',fr:'Rôle non établi pour cet exemplaire'},
 'printed-decoration':{en:'Printed decoration wording',fr:'Texte imprimé du décor'},
 'country-word':{en:'Country wording, not a workshop signature',fr:'Mention d’un pays, pas une signature d’atelier'},
 'literal-number':{en:'Literal number, not a measured size',fr:'Nombre relevé, pas une taille mesurée'},
 'part-name':{en:'Name on this part only',fr:'Nom relevé uniquement sur cette partie'},
 'champagne-house':{en:'Champagne house name, not the vessel maker',fr:'Nom d’une maison de champagne, pas celui du fabricant du récipient'}
};
const roleContext={
 'champagne-house':{
  specimen:'wide-blue-champagne-basin-with-pommery-lettering-d3c087c5bd',text:'CHAMPAGNE POMMERY',
  url:'https://www.champagnepommery.com/',
  label:{en:'Pommery: official house site',fr:'Site officiel de la maison Pommery'}}
};
function hasBytes(root,href,expected){
 try{return createHash('sha256').update(fs.readFileSync(path.join(root,href.slice(1)))).digest('hex')===expected;}
 catch{return false;}
}
function select(inputs,bundle=configured){
 if(!shape(bundle,['version','observations'])||bundle.version!==1||!Array.isArray(bundle.observations)||bundle.observations.length>50)throw Error('Invalid mark-photo evidence manifest');
 const seen=new Set(),keyed=new Map(),sample=[];
 for(const o of bundle.observations){
  if(!shape(o,['id','specimen','part','text','role','assets','recordSha256'])||!key(o.id)||!key(o.specimen)||!plain(o.text)||
   !Object.hasOwn(parts,o.part)||!Object.hasOwn(roleText,o.role)||!digest(o.recordSha256)||seen.has(o.id)||
   !Array.isArray(o.assets)||o.assets.length!==2||o.assets.some(a=>!shape(a,['path','sha256'])||typeof a.path!=='string'||!digest(a.sha256)))
   throw Error('Invalid literal mark, role or pin');
  const compound=[o.specimen,o.part,o.text].join(':');
  if(keyed.has(compound))throw Error('Duplicate photo-backed literal mark');
  seen.add(o.id);keyed.set(compound,o);
  const context=roleContext[o.role];
  if(context&&(context.specimen!==o.specimen||context.text!==o.text))throw Error('Scope mismatch for contextual mark designation');
  const small=o.assets.find(a=>a.path.endsWith('-small.webp')),full=o.assets.find(a=>a.path.endsWith('.webp')&&!a.path.endsWith('-small.webp'));
  if(!small||!full||full.path!==small.path.replace('-small.webp','.webp'))throw Error('Mark proof requires the matching small and full view');
  const pin=inputs.pins[o.specimen];
  const exists=pin?.assets.some(a=>a.path===full.path&&a.sha256===full.sha256);
  if(!exists||!full.path.startsWith('/img/archive-specimens/'+o.specimen+'/')||!/^view-[1-9][0-9]*\.webp$/.test(full.path.slice(('/img/archive-specimens/'+o.specimen+'/').length))||
    !hasBytes(inputs.outRoot,full.path,full.sha256))continue;
  const candidate={group:'mark-photo',feature:o.id,specimen:o.specimen,asset:small,recordSha256:o.recordSha256};
  sample.push({candidate,o,full,context});
 }
 const exact=selectPhotoEvidence({...inputs,owners:[{objects:inputs.records}],specs:sample.map(r=>r.candidate),features:{'mark-photo':sample.map(r=>r.o.id)}});
 return exact.map(row=>{
  const {o,full,context}=sample.find(p=>p.o.id===row.feature);
  return {...row,part:parts[o.part],text:o.text,role:o.role,full:full.path,context};
 });
}
const copy={
 en:{title:'Read the mark before naming the maker',none:'Do not fill in missing or uncertain characters. Keep the text, the part it sits on and its possible role separate. A mark does not establish a date, fit or authenticity.',number:'Only a number?',n1:'Compare the',n2:'recorded “31” on a lid',n3:'and',n4:'recorded “32” beneath different dishes',n5:'; these are recorded locations, not a size conversion or identification.',photo:'Open full photograph',record:'Read the archive record',
  checklist:'Photos to ask for',items:['An overview with the complete item in frame.','A sharp, straight-on photo of the exact mark in angled light.','Separate views of the lid underside and vessel base. Note the side and which loose parts are shown.'],
  documented:'When a museum names the commissioning company and maker',documentedText:'For its own bucket, inv. 47152, the Musée des Arts Décoratifs separates the CGT company initials on the side from CHRISTOFLE under the vessel. That finding applies to the museum specimen only.',
  date:'A dated document is not a dated object',dateText:'Industriemuseum Gent dates advertisement RE00001 to 1959. Its catalogue entry does not date the photographed specimens above.'},
 fr:{title:'Lire le marquage avant de nommer le fabricant',none:'Ne complétez pas les caractères incertains ou absents. Distinguez le texte, la partie où il se trouve et son rôle éventuel. Un marquage n’établit ni la date, ni la compatibilité, ni l’authenticité.',number:'Un numéro seulement ?',n1:'Comparez le',n2:'« 31 » relevé sur un couvercle',n3:'et le',n4:'« 32 » relevé sous plusieurs plats',n5:' : ce sont des emplacements relevés, pas une conversion de taille ni une identification.',photo:'Ouvrir la photo en grand',record:'Consulter la fiche d’archive',
  checklist:'Photos à demander',items:['Une vue d’ensemble avec l’objet entier dans le cadre.','Un gros plan net et de face du marquage, sous une lumière rasante.','Des photos séparées du dessous du couvercle et du fond. Notez le côté et les pièces amovibles visibles.'],
  documented:'Quand le musée distingue le commanditaire du fabricant',documentedText:'Pour son seau inv. 47152, le Musée des Arts Décoratifs distingue le sigle CGT sur le côté de la marque CHRISTOFLE sous la pièce. Ce constat concerne seulement l’exemplaire du musée.',
  date:'La date d’un document n’est pas celle d’une pièce',dateText:'L’Industriemuseum de Gand date la publicité RE00001 de 1959. Sa notice ne date pas les exemplaires photographiés ci-dessus.'}
};
const id='cc-photo-mark-provenance';
const comparisonId='cc-cocotte-mark-positions';
const positions=[
  {feature:'ribbed-base-name',text:'LE CREUSET',part:'Underside',slug:'red-orange-cocotte-with-ribbed-le-creuset-base',view:2,
    en:'Follow the parallel ribs to the smooth panel near the edge. The name on the base gives no production date.',
    fr:'Suivez les nervures parallèles jusqu’au cartouche lisse près du bord. Le nom sur le fond ne donne pas la date de fabrication.'},
  {feature:'ring-base-26',text:'26',part:'Underside',slug:'red-round-cousances-cocotte-with-ring-base-and-26-lid',view:2,
    en:'Look inside the large ring on the red pot. A smaller circle surrounds 26 with COUSANCES and MADE IN FRANCE.',
    fr:'À l’intérieur du grand anneau de la cuve rouge, un petit cercle entoure le 26 avec COUSANCES et MADE IN FRANCE.'},
  {feature:'red-lid-26',text:'26',part:'Lid',slug:'red-round-cousances-cocotte-with-ring-base-and-26-lid',view:3,
    en:'On the red lid, 26 sits above COUSANCES near the fastener. Record it separately from the base. The repeated number cannot prove an original pairing.',
    fr:'Au revers du couvercle rouge, le 26 se trouve au-dessus de COUSANCES, près de la fixation. Relevez-le séparément du fond. Sa répétition ne prouve pas un assemblage d’origine.'},
  {feature:'amber-lid-12',text:'12',part:'Lid',slug:'oval-amber-cocotte-with-cousances-12-lid-mark',view:2,
    en:'On the amber oval example, 12 and COUSANCES are visible on the lid. The pot base is out of view. Leave its inscription unknown.',
    fr:'Sur l’exemplaire ovale ambré, le 12 et COUSANCES sont visibles sur le couvercle. Le fond de la cuve reste hors champ. Son inscription demeure inconnue.'}
];

function comparePositions(rows) {
  const selected=positions.map(({feature,text,part,slug,view})=>rows.find(row=>
    row.feature===feature && row.text===text && row.part.en===part && row.specimen===slug &&
    row.full==='/img/archive-specimens/'+slug+'/view-'+view+'.webp'));
  return selected.every(Boolean) ? selected : [];
}

function updateDatingLinks(root,rows) {
  const mount=/<section class="guide-section" id="dating-step-2"[^>]*>[\s\S]*?(?=\s*<\/section>)/;
  const pages=['en','fr'].map(lang=>{
    const file=path.join(root,lang,'guides/le-creuset-dating-guide.html');
    const original=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
    return {lang,file,original,html:original.replace(/\n        <p data-mark-positions>[^\n]*<\/p>/g,'')};
  });
  const ready=comparePositions(rows).length && pages.every(({lang,html})=>
    html.includes('rel="canonical" href="https://cookandcollect.eu/'+lang+'/guides/le-creuset-dating-guide.html"') &&
    html.split(mount).length===2);
  for (const {lang,file,original,html} of pages) {
    const label=lang==='fr'?'Comparer les inscriptions sur un fond nervuré, un fond à anneau et deux couvercles':
      'Compare markings on a ribbed base, a ring base and two lid undersides';
    const next=ready?html.replace(mount,block=>block+'\n        <p data-mark-positions><a href="../archive/#'+comparisonId+'">'+label+'</a></p>'):html;
    if(next!==original)fs.writeFileSync(file,next);
  }
}

function render(rows,model,l,esc,book=historyData){
 if(!rows.length)return '';
 const c=copy[l],registry=history.load(book);
 const h=registry.claims.get('ad-kind-date'), page=h&&registry.pages.get(h.pageId);
 const source=page&&registry.sources.get(page.sourceId);
 const dated=h?.reviewed&&h.scope==='document-only'&&h.type==='document-date'&&page?.id==='re00001'&&page?.type==='period-advertisement'&&source?.id==='industriemuseum';
 const contextual=registry.claims.get('cgt-marks'), objectRef=contextual&&registry.pages.get(contextual.pageId);
 const objectSource=objectRef&&registry.sources.get(objectRef.sourceId);
 const documented=contextual?.reviewed&&contextual.scope==='specimen-only'&&contextual.type==='specimen-inscription'&&
  objectRef?.id==='mad-47152'&&objectRef?.type==='museum-object'&&objectSource?.id==='mad-cgt';
 const available=new Set(Object.values(model.groups).flat().map(x=>x.text));
 const num=available.has('31')&&available.has('32')?
  '<p><strong>'+esc(c.number)+'</strong> '+esc(c.n1)+' <a href="#cc-archive-mark-3331">'+esc(c.n2)+'</a> '+esc(c.n3)+' <a href="#cc-archive-mark-3332">'+esc(c.n4)+'</a>'+esc(c.n5)+'</p>':'';
 const card=(r,note)=>'<article id="'+id+'-'+r.feature+'"><h3>'+esc(r.text)+'</h3><p>'+esc(r.part[l])+' · '+esc(roleText[r.role][l])+'</p>'+
 '<figure><img src="'+esc(r.image)+'" width="'+r.width+'" height="'+r.height+'" loading="lazy" decoding="async" alt="'+esc(r.alt[l])+'"></figure>'+(note?'<p>'+esc(note)+'</p>':'')+
 '<p><a href="'+esc(r.full)+'">'+esc(c.photo)+' · '+esc(r.text)+(note?' · '+esc(r.part[l]):'')+'</a></p><p><a href="'+esc(r.specimen)+'.html#cc-archive-recorded-markings">'+esc(c.record)+'</a></p>'+
 (r.context?'<p><a href="'+esc(r.context.url)+'">'+esc(r.context.label[l])+'</a></p>':'')+'</article>';
 const compared=comparePositions(rows);
 const remaining=rows.filter(r=>!compared.includes(r));
 const title=l==='fr'?'Fond ou couvercle ? Lire les marques de trois cocottes':'Base or lid? Reading the marks on three cocottes';
 const comparison=compared.length?'<div id="'+comparisonId+'"><h3>'+title+'</h3><div class="cc-cards">'+
   compared.map((r,i)=>card(r,positions[i][l])).join('')+'</div></div>':'';
 return '<section id="'+id+'" class="archive-section cc-compare" aria-labelledby="'+id+'-title"><h2 id="'+id+'-title">'+esc(c.title)+'</h2><p>'+esc(c.none)+'</p>'+
 comparison+'<div class="cc-cards">'+remaining.map(r=>card(r)).join('')+'</div>'+
 num+'<h3>'+esc(c.checklist)+'</h3><ol>'+c.items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'+
 (documented?'<h3>'+esc(c.documented)+'</h3><p>'+esc(c.documentedText)+' <a href="'+esc(objectSource.url)+'">'+esc(objectSource.publisher+' · 47152')+'</a></p>':'')+
 (dated?'<h3>'+esc(c.date)+'</h3><p>'+esc(c.dateText)+' <a href="'+esc(source.url)+'">'+esc(source.publisher+' · RE00001')+'</a></p>':'')+'</section>';
}
function link(rows,slug,l,esc){
 const links=rows.filter(r=>r.specimen===slug);
 return links.map(r=>'<p class="archive-guide-link"><a href="./#'+id+'-'+r.feature+'">'+esc(copy[l].title)+' · '+esc(r.text)+(links.some(other=>other!==r&&other.text===r.text)?' · '+esc(r.part[l]):'')+'</a></p>').join('');
}
module.exports={select,render,link,roleText,id,comparePositions,updateDatingLinks};
