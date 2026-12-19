'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {selectPhotoEvidence}=require('./photo-evidence-lookup.cjs');
const {validate,asComparable}=require('../measurement-contract.cjs');
const configured=require('./archive-measurement-views.json');
const owners={'archive-baking-serving-dishes':'reference-archive-baking-serving-dishes.html','archive-cocottes':'reference-archive-cocottes.html'};
const names={
 'inner-length':['Inside length','Longueur intérieure'],'inner-width':['Inside width','Largeur intérieure'],
 'outer-length':['Outside body length','Longueur extérieure du corps'],'outer-width':['Outside body width','Largeur extérieure du corps'],
 'opening-rim-span':['Span at the pictured opening rim','Envergure au bord photographié'],
 'overall-handle-span':['Overall handle span','Encombrement total, anses comprises'],
 'body-height':['Apparent body height without lid','Hauteur apparente de la cuve sans couvercle'],
 'total-height':['Overall height','Hauteur totale'],'lid-seat-width':['Short lid-seat span','Petit axe de l’assise'],
 'lid-seat-length':['Long lid-seat span','Grand axe de l’assise']
};
const key=x=>typeof x==='string'&&x.length<=84&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
const digest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const closed=(x,fields)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join()===fields.split(' ').sort().join();
const plain=x=>typeof x==='string'&&x===x.trim()&&x.length>0&&x.length<=340&&!/[<>\x00-\x1f]/.test(x);
const pin=x=>closed(x,'path sha256')&&typeof x.path==='string'&&digest(x.sha256);
const exactBytes=(root,p,sha)=>{try{return createHash('sha256').update(fs.readFileSync(path.join(root,p.slice(1)))).digest('hex')===sha;}catch{return false;}};

function select(inputs,bundle=configured){
 if(!closed(bundle,'schema families')||bundle.schema!=='cc.archive-measurement-photo/1'||!Array.isArray(bundle.families)||bundle.families.length>8)throw Error('Invalid archive measurement bundle');
 const result=new Map(),seen=new Set();
 for(const f of bundle.families){
  if(!closed(f,'owner id specimens')||!Object.hasOwn(owners,f.owner)||!key(f.id)||seen.has(f.id)||
   !Array.isArray(f.specimens)||f.specimens.length<2||f.specimens.length>12)throw Error('Invalid or duplicate measurement family');
  seen.add(f.id);
  const theme=inputs.themes.find(r=>r.id===f.owner&&r.landing?.route===owners[f.owner]);
  if(!theme)continue;
  const members=new Map(theme.objects.map(o=>[o.slug,o])), included=new Set(), candidates=[];
  for(const s of f.specimens){
   if(!closed(s,'specimen recordSha256 observations')||!key(s.specimen)||included.has(s.specimen)||!digest(s.recordSha256)||
    !Array.isArray(s.observations)||!s.observations.length||s.observations.length>5)throw Error('Invalid measurement record');
   included.add(s.specimen);const onlyAxes=new Set();
   for(const o of s.observations){
    if(!closed(o,'axis unit range endpointNote asset full')||!Object.hasOwn(names,o.axis)||!closed(o.endpointNote,'en fr')||
      !Object.values(o.endpointNote).every(plain)||onlyAxes.has(o.axis)||!pin(o.asset)||!pin(o.full)||
      o.full.path!==o.asset.path.replace(/-small\.webp$/,'.webp'))throw Error('Invalid axis/pin or duplicate');
    onlyAxes.add(o.axis);
    const m={axis:o.axis,unit:o.unit,range:o.range,source:{kind:'archive-photo',specimenId:s.specimen,file:o.full.path,sha256:o.full.sha256}};
    validate({specimenId:s.specimen,makerId:null,reference:null,measurements:[m]});
    const p=inputs.pins[s.specimen];
    if(!asComparable(m)||!members.has(s.specimen)||!p?.assets?.some(a=>a.path===o.full.path&&a.sha256===o.full.sha256)||
       !exactBytes(inputs.outRoot,o.full.path,o.full.sha256))continue;
    candidates.push({group:f.id,feature:o.axis,specimen:s.specimen,asset:o.asset,recordSha256:s.recordSha256,original:o});
   }
  }
  const exact=selectPhotoEvidence({...inputs,owners:[theme],specs:candidates,features:{[f.id]:Object.keys(names)}});
  const bySpecimen=new Map(), columns=new Map();
  for(const row of exact){
   const evidence=candidates.find(x=>x.specimen===row.specimen&&x.feature===row.feature).original;
   const {axis,unit}=evidence,k=axis+':'+unit;
   const c=columns.get(k)??{axis,unit,count:0};c.count++;columns.set(k,c);
   const item=bySpecimen.get(row.specimen)??{object:members.get(row.specimen),measurements:new Map()};
   bySpecimen.set(row.specimen,item);item.measurements.set(k,{...row,...evidence});
  }
  const comparable=[...columns.values()].filter(c=>c.count>=2);
  if(bySpecimen.size<2||!comparable.length)continue;
  const rows=[...bySpecimen.values()].filter(r=>comparable.some(({axis,unit})=>r.measurements.has(axis+':'+unit)));
  const self={id:'cc-measured-'+f.id,route:owners[f.owner],rows,comparable,columns:[...columns.values()]};
  result.set(f.owner,[...(result.get(f.owner)??[]),self]);
 }
 return result;
}
const prose={
 en:{title:'Compare only the same photographed measurement',why:'An opening rim, the outside body and the full span with handles are different measurements. These ranges describe readings visible in the photos, not confirmed physical measurements. They do not predict fit, capacity or lid compatibility.',
 ask:'Measure the narrowest cupboard or oven opening and the space behind it. Ask for the full handle span and highest point with the lid on, then compare the same axes. For a replacement lid, ask for the dimensions of each seating rim separately.',specimen:'Archive specimen',blank:'Not recorded for this axis',photo:'View the tape endpoints',back:'Return to photographed measurements',single:'one recorded example'},
 fr:{title:'Comparer seulement les mêmes mesures photographiées',why:'Le bord de l’ouverture, le corps extérieur et l’encombrement avec les anses sont des mesures différentes. Ces plages décrivent des lectures visibles sur les photos, pas des mesures physiques confirmées. Elles ne prouvent ni l’encombrement réel, ni la contenance, ni la compatibilité des couvercles.',
 ask:'Mesurez l’ouverture la plus étroite du placard ou du four et l’espace derrière. Demandez l’encombrement avec les anses et le point le plus haut du couvercle, puis comparez les mêmes axes. Pour remplacer un couvercle, demandez séparément les dimensions des deux assises.',specimen:'Exemplaire d’archive',blank:'Aucun relevé sur cet axe',photo:'Voir les extrémités de la mesure',back:'Revenir aux mesures photographiées',single:'un seul relevé'}
};
function render(model,owner,l,esc) {
 const c=prose[l],num=n=>new Intl.NumberFormat(l,{maximumFractionDigits:2}).format(n),lang=l==='fr'?1:0;
 return (model.get(owner)??[]).map(g=>{
  const cell=m=>m?'<strong>'+num(m.range[0])+'–'+num(m.range[1])+' '+esc(m.unit)+'</strong><br>'+esc(m.endpointNote[l])+
   '<br><a href="'+esc(m.full.path)+'">'+esc(c.photo)+' · '+esc(names[m.axis][lang])+'</a>':esc(c.blank);
  return '<section class="archive-section" id="'+g.id+'" aria-labelledby="'+g.id+'-title"><h2 id="'+g.id+'-title">'+esc(c.title)+'</h2><p>'+esc(c.why)+'</p><p>'+esc(c.ask)+'</p>'+
   '<div style="overflow-x:auto;max-width:100%" role="region" aria-labelledby="'+g.id+'-title" tabindex="0"><table><thead><tr><th scope="col">'+esc(c.specimen)+'</th>'+
   g.columns.map(({axis,unit,count})=>'<th scope="col">'+esc(names[axis][lang])+' ('+esc(unit)+')'+(count<2?' · '+esc(c.single):'')+'</th>').join('')+'</tr></thead><tbody>'+
   g.rows.map(r=>'<tr id="'+g.id+'-'+r.object.slug+'"><th scope="row"><a href="'+esc(r.object.slug)+'.html">'+esc(r.object[l].title)+'</a></th>'+
   g.columns.map(({axis,unit})=>'<td>'+cell(r.measurements.get(axis+':'+unit))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></section>';
 }).join('');
}
function backLinks(model,slug,l,esc){
 return [...model.values()].flat().filter(g=>g.rows.some(r=>r.object.slug===slug)).map(g=>'<p class="archive-guide-link"><a href="'+esc(g.route)+'#'+g.id+'-'+esc(slug)+'">'+esc(prose[l].back)+'</a></p>').join('');
}
function shortcuts(model,l,esc){
 return [...model.values()].flat().map(g=>'<p class="archive-guide-link"><a href="'+esc(g.route)+'#'+g.id+'">'+esc(prose[l].title)+'</a></p>').join('');
}
module.exports={select,render,backLinks,shortcuts,names};
