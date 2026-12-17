'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');

const owner='archive-cocottes';
const route='reference-archive-cocottes.html';
const section='cc-cocotte-recorded-measurements', fragment='cc-archive-recorded-dimensions';
const pins=Object.freeze({
 'cousances-oval-black-cast-iron-cocotte-with-bridge-handle-9a2f28':'355c66fef0aac24b8534eedac885222d757f8cd864a10bb9a4c8c0f536d4d3b7',
 'french-cast-iron-round-cocotte-in-green-marked-24-and-france-b5986b':'fd68e8ec32bcff547a178a78bf04def725735e2910e85bef5bf093cd9242b5ea',
 'le-creuset-cousances-round-cocotte-in-glossy-brown-enamel-ebf854':'88a967b7702754c98916184a5aaab2916297ceaa024ddbdc0fba01ac55719689',
 'le-creuset-round-casserole-with-integrated-bridge-handle-e67c3e':'e260ecc7112bee87f84895bff4a4407038bfa9e12d22b9bbde0fa5351555c753',
 'le-creuset-vintage-oval-cocotte-in-shaded-brown-and-tan-0164f6':'8c13bed0bf386a5bd5e3fcc704a36efaf370ef52423f85a2f3ed52e41878227c',
 'nomar-paul-bocuse-oval-automijoteur-cocotte-in-matte-black-157cad':'8ed612e0ff509bc8693c93cf6a7f25fc3e0d0d3ca98997ce43f57b2b40878bbe'
});
const metric=new Map([['Diameter','Diamètre'],['Length','Longueur'],['Width','Largeur'],['Height','Hauteur']]);

function admit(sourceDir,records,owners,{evidence=pins,read=fs.readFileSync}={}){
 const bySlug=new Map(),groups={diameter:[],axes:[],one:[]};
 if(owners.filter(g=>g.id===owner).length!==1||!owners.some(g=>g.id===owner&&g.landing?.route===route))return {bySlug,groups};
 for(const record of records){
  if(!record||typeof record.slug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.slug)||
   !Object.hasOwn(evidence,record.slug)||record.category!=='Cocottes'||record.shop_item||bySlug.has(record.slug))continue;
  let raw;
  try{
   const bytes=read(path.join(sourceDir,record.slug,'info.json'));
   if(createHash('sha256').update(bytes).digest('hex')!==evidence[record.slug])continue;
   raw=JSON.parse(bytes);
  }catch{continue;}
  if(raw.slug!==record.slug||raw.category!==record.category||
   JSON.stringify(raw.dimensions)!==JSON.stringify(record.dimensions)||
   raw.en?.title!==record.en?.title||raw.fr?.title!==record.fr?.title)continue;
  const labels=new Set(),dimensions=[];
  for(const d of record.dimensions){
   const en=d?.label?.en,fr=d?.label?.fr,e=/^(about )?(\d+(?:\.\d+)?) cm$/.exec(d?.value?.en),
    f=/^(environ )?(\d+(?:,\d+)?) cm$/.exec(d?.value?.fr);
   if(labels.has(en)||!metric.has(en)||metric.get(en)!==fr||!e||!f||Boolean(e[1])!==Boolean(f[1])||Number(e[2])!==Number(f[2].replace(',','.'))){
    dimensions.length=0;break;
   }
   labels.add(en);dimensions.push(d);
  }
  if(!dimensions.length)continue;
  const group=labels.has('Diameter')?'diameter':labels.has('Length')&&labels.has('Width')?'axes':
   labels.has('Length')||labels.has('Width')?'one':null;
  if(!group)continue;
  const item={slug:record.slug,en:record.en.title,fr:record.fr.title,dimensions};
  bySlug.set(item.slug,item);groups[group].push(item);
 }
 return {bySlug,groups};
}

function render(themeId,model,code,esc){
 if(themeId!==owner||!model.bySlug.size)return '';
 const fr=code==='fr';
 const headings=fr?{diameter:'Diamètre indiqué',axes:'Longueur et largeur indiquées',one:'Un seul axe horizontal indiqué'}:
  {diameter:'Reported diameter',axes:'Reported length and width',one:'Only one horizontal axis reported'};
 const title=fr?'Quelles mesures figurent sur ces fiches de cocottes ?':'Which measurements are recorded for these cocottes?';
 const lead=fr?'Ces valeurs sont reprises des fiches d’archive, sans déduire une autre mesure ni une capacité. Elles n’indiquent pas toujours le point de mesure ou si les anses et le couvercle sont inclus.':'These values are reproduced from the archive records. They do not establish another dimension or a capacity. The records do not always say where measurements were taken or whether they include handles and lid.';
 const ask=fr?'Pour vérifier le rangement, demandez la largeur hors tout, anses comprises, et la hauteur avec le couvercle en place. Pour un couvercle de remplacement, demandez séparément les dimensions du rebord d’appui.':'For storage, ask for the total width across the handles and the height with the lid on. For a replacement lid, ask separately for the measurements at the seating rim.';
 return '<section id="'+section+'" class="archive-section cc-compare" aria-labelledby="'+section+'-title"><h2 id="'+section+'-title">'+title+'</h2><p>'+lead+'</p><p>'+ask+'</p>'+
 Object.entries(model.groups).map(([group,items])=>items.length?
  '<details data-cc-measurement-group="'+group+'"><summary>'+headings[group]+'</summary><ul>'+items.map(x=>'<li><a href="'+esc(x.slug)+'.html#'+fragment+'">'+esc(x[code])+'</a><ul>'+
  x.dimensions.map(d=>'<li>'+esc(d.label[code])+': '+esc(d.value[code])+'</li>').join('')+'</ul></li>').join('')+'</ul></details>':'').join('')+'</section>';
}
function link(model,slug,code){
 if(!model.bySlug.has(slug))return '';
 return '<p class="archive-guide-link"><a href="'+route+'#'+section+'">'+(code==='fr'?'Comparer les mesures relevées sur d’autres cocottes':'Compare recorded measurements from other cocottes')+'</a></p>';
}
module.exports={admit,render,link,owner,route,section,fragment,pins};
